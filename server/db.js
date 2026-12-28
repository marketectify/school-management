import mongoose from 'mongoose';
import { catalog, roles } from '../catalog.js';
import { isOptional } from '../modules/index.js';

export async function connect() {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/school_management', {
    serverSelectionTimeoutMS: 5000,
  });
}

export const User = mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  username: { type:String, trim:true, lowercase:true, minlength:3, maxlength:30 },
  googleSub: { type:String, maxlength:255 },
  emailVerifiedAt: Date,
  sessionVersion: { type:Number, default:0 },
  totpOn: { type:Boolean },
  totpSecret: { type:String, select:false },
  totpBackup: { type:[String], select:false, default:undefined },
  totpStep: { type:Number, select:false },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: roles, required: true },
  roleId: { type: String, default: null },
  status: { type: String, enum: ['Active','Inactive','Blocked','Pending'], default: 'Active' },
  department: { type: String, maxlength:120, default:'' },
  phone: { type: String, maxlength:120, default:'' },
  branch: { type: String, maxlength:120, default:'' },
  lastLogin: Date,
  avatar: { type:String, default:'', maxlength:20000 },
  studentIds: [mongoose.Schema.Types.ObjectId],
  // The branch of a teacher, student or parent. Empty is the main school. Administrators work in every branch.
  schoolId: { type: mongoose.Schema.Types.ObjectId, default: null },
}, { timestamps: true }));
User.schema.index({ username:1 }, { unique:true, partialFilterExpression:{username:{$type:'string'}} });
User.schema.index({ googleSub:1 }, { unique:true, partialFilterExpression:{googleSub:{$type:'string'}} });

export const Session = mongoose.model('Session', new mongoose.Schema({
  digest: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  version: { type:Number, default:0 },
  demo: { type:Boolean },
  agent: { type:String, maxlength:300 },
  ip: { type:String, maxlength:60 },
  expiresAt: { type: Date, required: true, expires: 0 },
}));

export const models = Object.fromEntries(Object.entries(catalog).map(([key, definition]) => {
  const fields = Object.fromEntries(definition.fields.map(field => {
    const { key: name, type, options } = field;
    const required = !isOptional(field);
    if (type === 'number') return [name, { type: Number, min: 0, required }];
    if (type === 'ref') return [name, { type: mongoose.Schema.Types.ObjectId, required, ...(definition.lean && name === 'studentId' ? { index: true } : {}) }];
    if (type === 'items') return [name, { type: [{ _id: false, name: { type: String, maxlength: 200 }, quantity: Number, amount: Number }], default: undefined }];
    return [name, { type: String, trim: true, maxlength: type === 'image' ? 24000 : type === 'textarea' ? 4000 : 200, required,
      ...(type === 'select' ? { enum: required ? options : [...options, ''] } : {}) }];
  }));
  fields.custom = { type: Map, of: String, default: undefined };
  if (definition.personal) fields.ownerId = { type: mongoose.Schema.Types.ObjectId, required: true, index: true };
  if (!definition.personal) fields.schoolId = { type: mongoose.Schema.Types.ObjectId, index: true };
  const schema = new mongoose.Schema(fields, { timestamps: true, versionKey: false });
  if (definition.unique) {
    schema.index(Object.fromEntries(definition.unique.map(name => [name, 1])), { unique: true });
  }
  // Login sessions already use the sessions collection.
  const collection = key === 'sessions' ? 'class_sessions' : key;
  return [key, mongoose.model(key, schema, collection)];
}));
