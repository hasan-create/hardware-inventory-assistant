import mongoose from 'mongoose';

let activeMode = 'local-file';
let supportsTransactions = false;

export async function connectDatabase() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    activeMode = 'local-file';
    supportsTransactions = false;
    console.log(
      'MONGODB_URI not set — using local server JSON store (backend/data/store.json). Set MONGODB_URI to connect MongoDB.'
    );
    return { mode: activeMode, supportsTransactions };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
    });
    activeMode = 'mongodb';

    // Detect replica set / Atlas support for multi-document transactions
    try {
      const admin = mongoose.connection.db.admin();
      const info = await admin.command({ hello: 1 });
      supportsTransactions = Boolean(info.setName || info.msg === 'isdbgrid');
    } catch {
      supportsTransactions = false;
    }

    console.log(
      `Connected to MongoDB (multi-document transactions: ${supportsTransactions ? 'enabled' : 'atomic fallback'}).`
    );
    return { mode: activeMode, supportsTransactions };
  } catch (err) {
    console.error('MongoDB connection failed, falling back to local server store:', err?.message || err);
    activeMode = 'local-file';
    supportsTransactions = false;
    return { mode: activeMode, supportsTransactions, error: err?.message };
  }
}

export function getStorageInfo() {
  return {
    mode: activeMode,
    connectedToMongo: activeMode === 'mongodb' && mongoose.connection.readyState === 1,
    supportsTransactions,
  };
}
