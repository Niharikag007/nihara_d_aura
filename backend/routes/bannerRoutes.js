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

const DEFAULT_BANNERS = [
  {
    tag: 'EXCLUSIVE BRIDAL COLLECTION',
    title: 'Royal Kundan Jewellery & HD Bridal Makeup',
    subtitle: 'Statement Kundan-inspired fashion jewellery paired with HD bridal makeovers for your dream day.',
    badge: 'Fashion Jewellery & Bridal Glam',
    primaryCtaText: 'Shop Jewellery',
    primaryCtaLink: '/products?category=Artificial%20Jewellery',
    secondaryCtaText: 'Book Bridal Makeup',
    secondaryCtaLink: '/book',
    bgGradient: 'from-amber-950/80 via-stone-950/30 to-transparent',
    accentColor: '#C5A059',
    image: '/hero-slide-1.jpg',
    order: 0,
    isActive: true,
  },
  {
    tag: 'MAKEUP ARTISTRY STUDIO',
    title: 'HD & Airbrush Celebrity Makeup Looks',
    subtitle: 'Flawless skin finishes, dramatic eye styling, and premium international cosmetics crafted by expert artists.',
    badge: 'Specialist Makeup Artists Available',
    primaryCtaText: 'Book Appointment',
    primaryCtaLink: '/book',
    secondaryCtaText: 'View Makeup Services',
    secondaryCtaLink: '/services',
    bgGradient: 'from-rose-950/80 via-stone-950/30 to-transparent',
    accentColor: '#E09F67',
    image: '/hero-slide-2.jpg',
    order: 1,
    isActive: true,
  },
  {
    tag: 'BRIDAL FASHION JEWELLERY',
    title: 'Statement Bridal Jewellery',
    subtitle: 'Kundan-inspired sets, designer earrings, celebration bangles, and statement chokers designed to mesmerize.',
    badge: 'Lifetime Exchange & Free Shipping',
    primaryCtaText: 'Explore Jewellery',
    primaryCtaLink: '/products?category=Artificial%20Jewellery',
    secondaryCtaText: 'View Bestsellers',
    secondaryCtaLink: '/products',
    bgGradient: 'from-amber-950/80 via-stone-950/30 to-transparent',
    accentColor: '#D4AF37',
    image: '/hero-slide-3.jpg',
    order: 2,
    isActive: true,
  },
  {
    tag: 'FESTIVE GLAM & STUDIO SERVICES',
    title: 'Glamorous Party Makeup & Hair Styling',
    subtitle: 'Elevate your evening look with glowing highlighter sets, elegant hair updos, and festive shimmer packages.',
    badge: 'Festive Packages Up to 25% Off',
    primaryCtaText: 'Book Glam Session',
    primaryCtaLink: '/book',
    secondaryCtaText: 'Browse Products',
    secondaryCtaLink: '/products',
    bgGradient: 'from-purple-950/80 via-stone-950/30 to-transparent',
    accentColor: '#E5A744',
    image: '/hero-slide-4.jpg',
    order: 3,
    isActive: true,
  },
  {
    tag: 'HERITAGE BRIDAL SPLENDOR',
    title: 'Traditional Fashion Jewellery & Complete Makeover',
    subtitle: 'Complete head-to-toe royal wedding styling including maang tikka, bridal jewellery, and luxury saree draping.',
    badge: 'Nihara D Aura Signature Studio',
    primaryCtaText: 'Explore Bridal Studio',
    primaryCtaLink: '/book',
    secondaryCtaText: 'Shop Collection',
    secondaryCtaLink: '/products',
    bgGradient: 'from-amber-950/80 via-stone-950/30 to-transparent',
    accentColor: '#C5A059',
    image: '/hero-slide-5.jpg',
    order: 4,
    isActive: true,
  },
  {
    tag: 'FLAGSHIP SALON STUDIO',
    title: 'Master Salon Hair Cut, Styling & Blow Dry',
    subtitle: 'Experience luxury hair transformation by celebrity stylists using international hair care and organic nourishing elixirs.',
    badge: 'Greater Noida (West) Flagship Studio',
    primaryCtaText: 'Book Hair Appointment',
    primaryCtaLink: '/book',
    secondaryCtaText: 'View Hair Services',
    secondaryCtaLink: '/services',
    bgGradient: 'from-amber-950/80 via-stone-950/30 to-transparent',
    accentColor: '#D4AF37',
    image: '/hero-slide-6.jpg',
    order: 5,
    isActive: true,
  },
  {
    tag: 'BRIDAL MAKEOVER IN PROGRESS',
    title: 'HD Airbrush Bridal Makeup Artistry',
    subtitle: 'Precision HD airbrush foundation, contouring, and dramatic eye makeovers crafted live by master artists.',
    badge: '16-Hour Sweatproof & Waterproof Wear',
    primaryCtaText: 'Book Bridal Makeup',
    primaryCtaLink: '/book',
    secondaryCtaText: 'Explore Packages',
    secondaryCtaLink: '/services',
    bgGradient: 'from-rose-950/80 via-stone-950/30 to-transparent',
    accentColor: '#E09F67',
    image: '/hero-slide-7.jpg',
    order: 6,
    isActive: true,
  },
  {
    tag: 'LUXURY NAIL STUDIO',
    title: 'Rose Quartz Gel Extensions & Chrome Nail Art',
    subtitle: 'Salon-grade soft gel nail extensions, mirror chrome lacquer, and hand-painted metallic nail artistry.',
    badge: 'Long-Lasting 4-Week Shine',
    primaryCtaText: 'Book Nail Session',
    primaryCtaLink: '/book',
    secondaryCtaText: 'Shop Press-On Nails',
    secondaryCtaLink: '/products?category=Nails',
    bgGradient: 'from-purple-950/80 via-stone-950/30 to-transparent',
    accentColor: '#E5A744',
    image: '/hero-slide-8.jpg',
    order: 7,
    isActive: true,
  },
  {
    tag: 'WELLNESS & SPA THERAPY',
    title: '24K Pure Gold Facial & Radiance Spa',
    subtitle: 'Rejuvenating 24K gold foil facial, Kashmiri rose hydration, and soothing Ayurvedic face & neck massage.',
    badge: 'Instant Glow & Deep Hydration',
    primaryCtaText: 'Book Gold Facial',
    primaryCtaLink: '/book',
    secondaryCtaText: 'View Spa Services',
    secondaryCtaLink: '/services',
    bgGradient: 'from-amber-950/80 via-stone-950/30 to-transparent',
    accentColor: '#C5A059',
    image: '/hero-slide-9.jpg',
    order: 8,
    isActive: true,
  },
];

// Admin: Import default website banners (skips any already present by image path)
router.post('/seed-defaults', adminAuth, async (req, res) => {
  try {
    const existing = await Banner.find().select('image');
    const existingImages = new Set(existing.map((b) => b.image));
    const toInsert = DEFAULT_BANNERS.filter((b) => !existingImages.has(b.image));

    let inserted = [];
    if (toInsert.length > 0) {
      inserted = await Banner.insertMany(toInsert);
      if (req.io) {
        req.io.emit('banner:updated', { action: 'seed', count: inserted.length });
      }
    }

    const allBanners = await Banner.find().sort({ order: 1, createdAt: 1 });
    res.status(200).json({
      success: true,
      insertedCount: inserted.length,
      message: inserted.length > 0 ? `Imported ${inserted.length} website banners` : 'All default banners already exist',
      banners: allBanners.map(formatBanner),
    });
  } catch (error) {
    console.error('Error seeding default banners:', error);
    res.status(500).json({ success: false, message: 'Failed to import default banners' });
  }
});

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

router.DEFAULT_BANNERS = DEFAULT_BANNERS;
module.exports = router;
