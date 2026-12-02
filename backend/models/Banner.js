const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    subtitle: {
      type: String,
      default: '',
      trim: true,
    },
    tag: {
      type: String,
      default: 'FEATURED COLLECTION',
      trim: true,
    },
    badge: {
      type: String,
      default: '',
      trim: true,
    },
    image: {
      type: String,
      required: true,
      trim: true,
    },
    primaryCtaText: {
      type: String,
      default: 'Shop Now',
      trim: true,
    },
    primaryCtaLink: {
      type: String,
      default: '/products',
      trim: true,
    },
    secondaryCtaText: {
      type: String,
      default: '',
      trim: true,
    },
    secondaryCtaLink: {
      type: String,
      default: '/book',
      trim: true,
    },
    bgGradient: {
      type: String,
      default: 'from-amber-950/80 via-stone-950/30 to-transparent',
    },
    accentColor: {
      type: String,
      default: '#C5A059',
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Banner', bannerSchema);
