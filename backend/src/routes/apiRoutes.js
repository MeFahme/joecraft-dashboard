const express = require('express');
const router = express.Router();

const { wajibMasuk, wajibKunciBot } = require('../middleware/auth');
const batasLogin = require('../middleware/batasLogin');
const { validasi, skema } = require('../validation/skema');
const { login, gantiPassword, resetPasswordBot } = require('../controllers/authController');
const { getSummary } = require('../controllers/summaryController');
const { getForecast } = require('../controllers/forecastController');
const { getInsight } = require('../controllers/insightController');
const { exportExcel } = require('../controllers/exportController');
const {
  getAllTransactions,
  createTransaction,
  createBatch,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');

// Login terbuka. Semua rute di bawah baris router.use(wajibMasuk) butuh login.
router.post('/login', batasLogin.periksa, validasi(skema.login), login);
// Reset kata sandi lewat bot WhatsApp: hanya dengan kunci bot, tanpa login.
router.post('/bot/reset-password', wajibKunciBot, resetPasswordBot);
router.use(wajibMasuk);

router.put('/password', batasLogin.periksa, validasi(skema.gantiPassword), gantiPassword);

router.get('/summary', getSummary);
router.get('/forecast', getForecast);
router.get('/insight', getInsight);

router.get('/transactions', getAllTransactions);
router.post('/transactions', validasi(skema.transaksiBaru), createTransaction);
router.post('/transactions/batch', validasi(skema.transaksiBatch), createBatch);
router.get('/export.xlsx', exportExcel);
router.put('/transactions/:id', validasi(skema.idTransaksi, 'params'), validasi(skema.transaksiUbah), updateTransaction);
router.delete('/transactions/:id', validasi(skema.idTransaksi, 'params'), deleteTransaction);

module.exports = router;