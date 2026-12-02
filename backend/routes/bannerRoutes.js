const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Banner = require('../models/Banner');
const adminAuth = require('../middleware/adminAuth');
const upload = require('../middleware/upload');

const parseBoolean = (val, fallback = true) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    if (val.toLowerCase() === 'true') return true;
    if (val.toLowerCase() === 'false') return false;
  }
  return fallback;
};

const formatBanner = (b) => ({
  id: b._id,
  title: b.title,
  subtitle: b.subtitle,
  tag: b.tag,
  badge: b.badge,
  image: b.image,
  primaryCtaText: b.primaryCtaText,
  primaryCtaLink: b.primaryCtaLink,
  secondaryCtaText: b.secondaryCtaText,
  secondaryCtaLink: b.secondaryCtaLink,
  bgGradient: b.bgGradient,
  accentColor: b.accentColor,
  order: b.order ?? 0,
  isActive: b.isActive !== false,
  createdAt: b.createdAt,
  updatedAt: b.updatedAt,
});

// Public: Get active banners sorted by order
router.get('/', async (req, res) => {
  try {
    const banners = await Banner.find({ isActive: true }).sort({ order: 1, createdAt: 1 });
    res.status(200).json({
      success: true,
      count: banners.length,
      banners: banners.map(formatBanner),
    });
  } catch (error) {
    console.error('Error fetching active banners:', error);
    res.status(500).json({ success: false, message: 'Failed to load banners' });
  }
});

// Admin: Get all banners (active + inactive)
router.get('/all', adminAuth, async (req, res) => {
  try {
    const banners = await Banner.find().sort({ order: 1, createdAt: 1 });
    res.status(200).json({
      success: true,
      count: banners.length,
      banners: banners.map(formatBanner),
    });
  } catch (error) {
    console.error('Error fetching all banners:', error);
    res.status(500).json({ success: false, message: 'Failed to load banners' });
  }
});

// Admin: Create banner (supports multipart file upload or image URL)
router.post('/', adminAuth, upload.single('image'), async (req, res) => {
  try {
    const {
      title,
      subtitle = '',
      tag = 'FEATURED COLLECTION',
      badge = '',
      primaryCtaText = 'Shop Now',
      primaryCtaLink = '/products',
      secondaryCtaText = '',
      secondaryCtaLink = '/book',
      bgGradient = 'from-amber-950/80 via-stone-950/30 to-transparent',
      accentColor = '#C5A059',
      order = 0,
      isActive = true,
    } = req.body;

    const imagePath = req.file
      ? `/uploads/${req.file.filename}`
      : (req.body.image || '').trim();

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Banner title is required' });
    }
    if (!imagePath) {
      return res.status(400).json({ success: false, message: 'Banner image is required' });
    }

    const banner = new Banner({
      title: title.trim(),
      subtitle: String(subtitle || '').trim(),
      tag: String(tag || 'FEATURED COLLECTION').trim(),
      badge: String(badge || '').trim(),
      image: imagePath,
      primaryCtaText: String(primaryCtaText || 'Shop Now').trim(),
      primaryCtaLink: String(primaryCtaLink || '/products').trim(),
      secondaryCtaText: String(secondaryCtaText || '').trim(),
      secondaryCtaLink: String(secondaryCtaLink || '/book').trim(),
      bgGradient: String(bgGradient || 'from-amber-950/80 via-stone-950/30 to-transparent'),
      accentColor: String(accentColor || '#C5A059'),
      order: Number(order) || 0,
      isActive: parseBoolean(isActive, true),
    });

    const saved = await banner.save();

    if (req.io) {
      req.io.emit('banner:updated', { action: 'create', banner: formatBanner(saved) });
    }

    res.status(201).json({
      success: true,
      message: 'Banner created successfully',
      banner: formatBanner(saved),
    });
  } catch (error) {
    console.error('Error creating banner:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create banner' });
  }
});

// Admin: Update banner
const updateBannerHandler = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid banner ID' });
    }

    const existing = await Banner.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    const update = {};
    const textFields = [
      'title',
      'subtitle',
      'tag',
      'badge',
      'primaryCtaText',
      'primaryCtaLink',
      'secondaryCtaText',
      'secondaryCtaLink',
      'bgGradient',
      'accentColor',
    ];

    for (const field of textFields) {
      if (req.body[field] !== undefined) {
        update[field] = String(req.body[field]).trim();
      }
    }

    if (req.body.order !== undefined) {
      update.order = Number(req.body.order) || 0;
    }

    if (req.body.isActive !== undefined) {
      update.isActive = parseBoolean(req.body.isActive, existing.isActive);
    }

    if (req.file) {
      update.image = `/uploads/${req.file.filename}`;
    } else if (req.body.image !== undefined && String(req.body.image).trim()) {
      update.image = String(req.body.image).trim();
    }

    const updated = await Banner.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    });

    if (req.io) {
      req.io.emit('banner:updated', { action: 'update', banner: formatBanner(updated) });
    }

    res.status(200).json({
      success: true,
      message: 'Banner saved successfully',
      banner: formatBanner(updated),
    });
  } catch (error) {
    console.error('Error updating banner:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update banner' });
  }
};

router.put('/:id', adminAuth, upload.single('image'), updateBannerHandler);
router.patch('/:id', adminAuth, upload.single('image'), updateBannerHandler);

// Admin: Delete banner
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid banner ID' });
    }

    const deleted = await Banner.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    if (req.io) {
      req.io.emit('banner:updated', { action: 'delete', id });
    }

    res.status(200).json({
      success: true,
      message: 'Banner deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting banner:', error);
    res.status(500).json({ success: false, message: 'Failed to delete banner' });
  }
});

module.exports = router;
