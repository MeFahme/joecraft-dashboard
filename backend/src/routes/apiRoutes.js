const express = require('express');
const router = express.Router();

const { wajibMasuk } = require('../middleware/auth');
const batasLogin = require('../middleware/batasLogin');
const { login } = require('../controllers/authController');
const { getSummary } = require('../controllers/summaryController');
const { getForecast } = require('../controllers/forecastController');
const {
  getAllTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');

// Login terbuka. Semua rute di bawah baris router.use(wajibMasuk) butuh login.
router.post('/login', batasLogin.periksa, login);
router.use(wajibMasuk);

router.get('/summary', getSummary);
router.get('/forecast', getForecast);

router.get('/transactions', getAllTransactions);
router.post('/transactions', createTransaction);
router.put('/transactions/:id', updateTransaction);
router.delete('/transactions/:id', deleteTransaction);

module.exports = router;