const express = require("express");
const router = express.Router();
const Department = require("../models/Department");
const { protect, authorize } = require("../middleware/auth");

// @desc Get all departments
// @route GET /api/departments
router.get("/", async (req, res, next) => {
  try {
    const departments = await Department.find({ isActive: true }).select(
      "_id name description",
    );
    res.status(200).json({
      success: true,
      data: departments,
    });
  } catch (error) {
    next(error);
  }
});

// @desc Get single department
// @route GET /api/departments/:id
router.get("/:id", async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id).populate(
      "manager",
      "firstName lastName email",
    );

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found",
      });
    }

    res.status(200).json({
      success: true,
      data: department,
    });
  } catch (error) {
    next(error);
  }
});

// @desc Create a department
// @route POST /api/departments
router.post("/", protect, authorize("admin"), async (req, res, next) => {
  try {
    const { name, description, email, phone, manager } = req.body;
    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: "Name is required" });
    }

    const existing = await Department.findOne({ name });
    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: "Department already exists" });
    }

    const dept = await Department.create({
      name,
      description,
      email,
      phone,
      manager,
    });
    res.status(201).json({ success: true, data: dept });
  } catch (error) {
    next(error);
  }
});

// @desc Update a department
// @route PUT /api/departments/:id
router.put("/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const updates = req.body;
    const dept = await Department.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    });
    if (!dept)
      return res
        .status(404)
        .json({ success: false, message: "Department not found" });
    res.status(200).json({ success: true, data: dept });
  } catch (error) {
    next(error);
  }
});

// @desc Delete (deactivate) a department
// @route DELETE /api/departments/:id
router.delete("/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const dept = await Department.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true },
    );
    if (!dept)
      return res
        .status(404)
        .json({ success: false, message: "Department not found" });
    res.status(200).json({ success: true, message: "Department deactivated" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
