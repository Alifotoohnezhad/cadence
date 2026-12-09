import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IComment extends Document {
  workspaceId: Types.ObjectId;
  taskId: Types.ObjectId;
  authorId: Types.ObjectId;
  content: string;
  mentionUserIds: Types.ObjectId[];
  parentCommentId?: Types.ObjectId | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    taskId: { type: Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 3000 },
    mentionUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    parentCommentId: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

CommentSchema.index({ workspaceId: 1, taskId: 1, createdAt: 1 });

export const CommentModel: Model<IComment> =
  (mongoose.models.Comment as Model<IComment>) ||
  mongoose.model<IComment>("Comment", CommentSchema);
