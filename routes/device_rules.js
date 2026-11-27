const express = require('express');
const router = express.Router();
const deviceRulesRepository = require('../repositories/deviceRulesRepository');
const { normalizeRuleInput } = require('../utils/ruleInput');

// Get rules for a device
router.get('/:deviceId', async (req, res) => {
  const { deviceId } = req.params;
  try {
    const rows = await deviceRulesRepository.findByDevice(deviceId);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error fetching device rules");
  }
});


// Save/Update rules for a device
router.post('/:deviceId', async (req, res) => {
  const { deviceId } = req.params;
  const { rule_id: ruleId } = req.body;
  const rule = normalizeRuleInput(req.body);

  try {
    if (ruleId) {
      const updatedRows = await deviceRulesRepository.update(deviceId, ruleId, rule);

      if (updatedRows === 0) {
        return res.status(404).send("Rule not found for this device");
      }

      return res.send("Rules updated successfully");
    }

    const insertId = await deviceRulesRepository.insert(deviceId, rule);

    res.json({ message: "Rules saved successfully", rule_id: insertId });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error saving device rules");
  }
});


// Delete one rule by rule_id (NOT device_id)
router.delete('/rule/:ruleId', async (req, res) => {
  const { ruleId } = req.params;

  try {
    const deletedRows = await deviceRulesRepository.remove(ruleId);

    if (deletedRows === 0) {
      return res.status(404).send("Rule not found");
    }

    res.send("Rule deleted");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error deleting rule");
  }
});


module.exports = router;
