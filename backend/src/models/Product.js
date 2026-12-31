import mongoose from 'mongoose';

export const ALLOWED_UNITS = [
  'Pieces',
  'Pairs',
  'Boxes',
  'Kilograms',
  'Rolls',
  'Sheets',
  'Packets',
  'Sets',
];

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: 140,
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    category: {
      type: String,
      default: 'Other',
      trim: true,
      maxlength: 80,
    },
    quantity: {
      type: Number,
      default: null,
      min: [0, 'Quantity cannot be negative'],
    },
    hasConfirmedQuantity: {
      type: Boolean,
      default: false,
    },
    unit: {
      type: String,
      default: 'Pieces',
      trim: true,
      maxlength: 40,
    },
    unitDisplay: {
      type: String,
      default: 'Pieces',
      trim: true,
      maxlength: 60,
    },
    stockRange: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    priceRange: {
      type: String,
      default: '',
      trim: true,
      maxlength: 180,
    },
    priceUnit: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    purchasePrice: {
      type: Number,
      default: null,
      min: [0, 'Purchase price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      default: null,
      min: [0, 'Selling price cannot be negative'],
    },
    lowStockThreshold: {
      type: Number,
      default: null,
      min: [0, 'Low-stock threshold cannot be negative'],
    },
    aliases: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    source: {
      type: String,
      enum: ['manual', 'csv'],
      default: 'manual',
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        return ret;
      },
    },
  }
);

productSchema.index({ name: 'text', category: 'text' });

const Product = mongoose.models.Product || mongoose.model('Product', productSchema);

export default Product;
