const express = require('express');
const router = express.Router();
const groupsRepository = require('../repositories/groupsRepository');

const DUPLICATE_GROUP_MESSAGE = "Group with this name already exists in this city";
const INVALID_QR_IDS_MESSAGE = "Invalid qr_ids array";

const isNonEmptyArray = (value) => Array.isArray(value) && value.length > 0;

// Shared error handling for create/update: duplicate name -> 400, anything else -> 500.
function respondToWriteError(err, res, fallbackMessage) {
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(400).send(DUPLICATE_GROUP_MESSAGE);
  }
  console.error(err);
  res.status(500).send(fallbackMessage);
}

// Builds the handler shared by assign_qrcodes and unassign_qrcodes.
function qrMembershipHandler({ change, doneText, errorMessage }) {
  return async (req, res) => {
    const { id } = req.params;
    const { qr_ids: qrIds } = req.body;

    if (!isNonEmptyArray(qrIds)) {
      return res.status(400).send(INVALID_QR_IDS_MESSAGE);
    }

    try {
      await change(id, qrIds);
      res.send(`${qrIds.length} QR codes ${doneText}`);
    } catch (err) {
      console.error(err);
      res.status(500).send(errorMessage);
    }
  };
}

// Get all system groups (optionally filter by city)
router.get('/', async (req, res) => {
  try {
    res.json(await groupsRepository.findAll(req.query.cityId));
  } catch (err) {
    console.error(err);
    res.status(500).send("Error fetching system groups");
  }
});

// Create a new system group
router.post('/', async (req, res) => {
  const { city_id, group_name, description } = req.body;

  if (!city_id || !group_name) {
    return res.status(400).send("Missing city_id or group_name");
  }

  try {
    const id = await groupsRepository.create(city_id, group_name, description);
    res.status(201).json({ id, message: "System group created successfully" });
  } catch (err) {
    respondToWriteError(err, res, "Error creating system group");
  }
});

// Update a system group
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { group_name, description } = req.body;

  if (!group_name) {
    return res.status(400).send("Missing group_name");
  }

  try {
    await groupsRepository.update(id, group_name, description);
    res.send("System group updated successfully");
  } catch (err) {
    respondToWriteError(err, res, "Error updating system group");
  }
});

// Delete a system group
router.delete('/:id', async (req, res) => {
  try {
    await groupsRepository.remove(req.params.id);
    res.send("System group deleted successfully");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error deleting system group");
  }
});

// Assign QR codes to a system group
router.post('/:id/assign_qrcodes', qrMembershipHandler({
  change: groupsRepository.assignQrCodes,
  doneText: 'assigned to group',
  errorMessage: "Error assigning QR codes to group",
}));

// Unassign QR codes from a system group
router.post('/:id/unassign_qrcodes', qrMembershipHandler({
  change: groupsRepository.unassignQrCodes,
  doneText: 'unassigned from group',
  errorMessage: "Error unassigning QR codes from group",
}));

// Get QR codes for a specific group
router.get('/:id/qrcodes', async (req, res) => {
  try {
    res.json(await groupsRepository.findQrCodes(req.params.id));
  } catch (err) {
    console.error(err);
    res.status(500).send("Error fetching QR codes for group");
  }
});

module.exports = router;
