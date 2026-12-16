const express = require('express');
const multer = require('multer');
const router = express.Router();
const { Vehicle, ImportBatch, serializeDoc } = require('../mongo');
const { RDA_COLUMNS } = require('../columnMapping');
const {
  inspectWorkbookBuffer,
  importWorkbookBuffer,
  exportVehiclesToExcel,
  generateTemplateBuffer,
} = require('../excelService');
const { buildMongoFilter } = require('./vehicles');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'File exceeds the 100 MB upload limit.'
          : `Upload error: ${err.message}`;
      return res.status(400).json({ error: msg });
    }
    return res.status(400).json({ error: err.message || 'File upload failed.' });
  });
}

router.post('/preview', handleUpload, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No Excel or CSV file uploaded.' });
    }
    const sheets = inspectWorkbookBuffer(req.file.buffer);
    res.json({
      filename: req.file.originalname,
      size: req.file.size,
      sheets,
      canonicalColumns: RDA_COLUMNS.map((c) => ({
        key: c.key,
        label: c.label,
        excelHeader: c.excelHeader,
        group: c.group,
      })),
    });
  } catch (err) {
    res.status(400).json({ error: `Failed to parse file: ${err.message}` });
  }
});

router.post('/import', handleUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No Excel or CSV file uploaded.' });
    }

    let selectedSheets = [];
    if (req.body.selectedSheets) {
      selectedSheets = JSON.parse(req.body.selectedSheets);
    }

    let customMappings = {};
    if (req.body.customMappings) {
      customMappings = JSON.parse(req.body.customMappings);
    }

    const duplicateMode = req.body.duplicateMode || 'update';
    const clearDemo = req.body.clearDemo === 'true' || req.body.clearDemo === true;

    const result = await importWorkbookBuffer({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      selectedSheets,
      customMappings,
      duplicateMode,
      clearDemo,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `Import failed: ${err.message}` });
  }
});

router.get('/export', async (req, res) => {
  try {
    const filter = buildMongoFilter(req.query);
    const vehicles = await Vehicle.find(filter).sort({ _id: 1 }).lean();

    const includeHistory = req.query.includeHistory !== 'false';
    const buffer = await exportVehiclesToExcel(vehicles, includeHistory);

    const dateStr = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="RDA_Vehicle_Registry_${dateStr}.xlsx"`
    );
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: `Export failed: ${err.message}` });
  }
});

router.get('/template', (_req, res) => {
  try {
    const buffer = generateTemplateBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="RDA_Vehicle_Import_Template.xlsx"'
    );
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: `Template generation failed: ${err.message}` });
  }
});

router.get('/batches', async (_req, res) => {
  try {
    const docs = await ImportBatch.find({}).sort({ _id: -1 }).limit(20).lean();
    res.json({ batches: docs.map(serializeDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
