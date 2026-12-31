import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    productNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    categorySnapshot: {
      type: String,
      default: 'Other',
      trim: true,
    },
    type: {
      type: String,
      enum: ['SALE', 'PURCHASE'],
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [0.01, 'Quantity must be greater than zero'],
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      default: null,
      min: [0, 'Price cannot be negative'],
    },
    previousQuantity: {
      type: Number,
      required: true,
    },
    newQuantity: {
      type: Number,
      required: true,
    },
    source: {
      type: String,
      enum: ['manual', 'voice', 'voice-ai'],
      default: 'manual',
    },
    rawInput: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    clientRequestId: {
      type: String,
      default: null,
      sparse: true,
      unique: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        ret.productId = String(ret.productId);
        return ret;
      },
    },
  }
);

const Transaction =
  mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);

export default Transaction;
