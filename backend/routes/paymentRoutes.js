const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const router = express.Router();
const auth = require('../middleware/auth');
const Order = require('../models/Order');
const { notifyNewOrder } = require('../utils/mailer');

function getRazorpay() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return { razorpay: null, keyId: null, keySecret: null };

  try {
    const Razorpay = require('razorpay');
    return {
      razorpay: new Razorpay({ key_id: keyId, key_secret: keySecret }),
      keyId,
      keySecret
    };
  } catch (error) {
    console.error('Failed to initialize Razorpay:', error.message);
    return { razorpay: null, keyId: null, keySecret: null };
  }
}

// Public: Returns whether a real gateway is configured so the frontend can show/hide options
router.get('/config', (req, res) => {
  const { razorpay, keyId } = getRazorpay();
  res.status(200).json({
    success: true,
    gatewayEnabled: Boolean(razorpay && keyId),
    keyId: razorpay ? keyId : null,
  });
});

router.use(auth);

function requireUser(req, res) {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Sign in required' });
    return false;
  }
  return true;
}

// Create a Razorpay order for the given amount (INR)
router.post('/create-order', async (req, res) => {
  if (!requireUser(req, res)) return;
  const { razorpay } = getRazorpay();
  if (!razorpay) {
    return res.status(503).json({
      success: false,
      message: 'Online payment gateway is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
    });
  }

  const amountInr = Number(req.body.amount);
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    return res.status(400).json({ success: false, message: 'A valid amount is required' });
  }

  try {
    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(amountInr * 100), // paise
      currency: 'INR',
      receipt: `nda_${Date.now()}`,
      notes: { userId: String(req.user._id) },
    });

    res.status(201).json({
      success: true,
      order: {
        id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error('Razorpay order creation failed:', error.message);
    res.status(502).json({ success: false, message: 'Could not create payment order. Please try again.' });
  }
});

// Verify Razorpay payment signature and create (or mark Paid) the linked order
router.post('/verify', async (req, res) => {
  if (!requireUser(req, res)) return;
  const { keySecret } = getRazorpay();
  if (!keySecret) {
    return res.status(503).json({ success: false, message: 'Payment verification is not configured.' });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderData } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: 'Missing payment verification fields' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSignature !== razorpay_signature) {
    return res.status(400).json({ success: false, message: 'Payment signature verification failed' });
  }

  let order = await Order.findOne({ razorpayOrderId: razorpay_order_id, userId: req.user._id });
  if (order) {
    order.paymentStatus = 'Paid';
    order.razorpayPaymentId = razorpay_payment_id;
    await order.save();
    if (req.io) req.io.emit('order:updated', order);
  } else {
    if (!orderData || !Array.isArray(orderData.items) || orderData.items.length === 0) {
      return res.status(400).json({ success: false, message: 'Order details are required to create a verified order.' });
    }

    const items = orderData.items.map(item => ({
      productId: mongoose.Types.ObjectId.isValid(item.productId) ? item.productId : undefined,
      name: item.name,
      price: Number(item.price) || 0,
      quantity: Number(item.qty || item.quantity) || 1,
      subtotal: Number(item.price) || 0,
    }));

    order = await Order.create({
      userId: req.user._id,
      customerName: orderData.customer || req.user.name,
      customerEmail: orderData.email || req.user.email,
      customerPhone: orderData.mobileNumber || orderData.phone || req.user.mobileNumber || req.user.phone || '',
      items,
      totalAmount: Number(orderData.totalAmount) || 0,
      status: 'Pending',
      paymentStatus: 'Paid',
      paymentMethod: 'ONLINE',
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      shippingAddress: typeof orderData.shippingAddress === 'string'
        ? { street: orderData.shippingAddress }
        : orderData.shippingAddress,
      notes: orderData.couponCode ? `Coupon: ${orderData.couponCode}` : '',
    });

    if (req.io) req.io.emit('order:created', { id: order._id });
    notifyNewOrder(order, String(order._id));
  }

  res.status(200).json({
    success: true,
    message: 'Payment verified successfully',
    order: {
      id: order._id,
      orderId: String(order._id),
      createdAt: order.createdAt,
      items: order.items,
      shippingAddress: order.shippingAddress,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      totalAmount: order.totalAmount,
      status: order.status,
    },
  });
});

module.exports = router;
