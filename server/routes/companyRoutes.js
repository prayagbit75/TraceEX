const express = require('express');
const router = express.Router();

const verifyToken = require('../middleware/verifyToken');
const validate = require('../middleware/validate');
const { listCompaniesQuerySchema, createCompanySchema } = require('../utils/validators');
const { getCompanies, createCompany } = require('../controllers/companyController');

router.get('/', validate(listCompaniesQuerySchema, 'query'), getCompanies);
router.post('/', verifyToken, validate(createCompanySchema), createCompany);

module.exports = router;
