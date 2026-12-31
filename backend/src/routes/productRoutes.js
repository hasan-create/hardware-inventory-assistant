import express from 'express';
import multer from 'multer';
import {
  getProducts,
  getProduct,
  addProduct,
  editProduct,
  removeProduct,
  importProductsCsv,
} from '../controllers/productController.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

router.get('/', getProducts);
router.post('/import', upload.single('file'), importProductsCsv);
router.get('/:id', getProduct);
router.post('/', addProduct);
router.put('/:id', editProduct);
router.delete('/:id', removeProduct);

export default router;
