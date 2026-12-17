const mongoose = require('mongoose');
const { ROLES } = require('../constants');

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ROLES, default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const householdSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    inviteCode: { type: String, required: true, unique: true, uppercase: true },
    members: { type: [memberSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

householdSchema.index({ 'members.user': 1 });

householdSchema.methods.roleOf = function roleOf(userId) {
  const m = this.members.find((x) => String(x.user?._id ?? x.user) === String(userId));
  return m ? m.role : null;
};

module.exports = mongoose.model('Household', householdSchema);
