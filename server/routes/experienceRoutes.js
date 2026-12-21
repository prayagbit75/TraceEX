const express = require('express');
const router = express.Router();

const verifyToken = require('../middleware/verifyToken');
const validate = require('../middleware/validate');
const {
    uuidParamSchema,
    listExperiencesQuerySchema,
    createExperienceSchema,
    updateExperienceSchema
} = require('../utils/validators');
const {
    getExperiences,
    getExperienceById,
    createExperience,
    updateExperience,
    deleteExperience
} = require('../controllers/experienceController');

router.get('/', validate(listExperiencesQuerySchema, 'query'), getExperiences);
router.get('/:id', validate(uuidParamSchema, 'params'), getExperienceById);

router.post('/', verifyToken, validate(createExperienceSchema), createExperience);
router.put(
    '/:id',
    verifyToken,
    validate(uuidParamSchema, 'params'),
    validate(updateExperienceSchema),
    updateExperience
);
router.delete('/:id', verifyToken, validate(uuidParamSchema, 'params'), deleteExperience);

module.exports = router;
