import express from "express";
import { getUsersForSidebar ,getMessages,sendMessage,editMessage,deleteMessage ,reactToMessage} from "../controllers/message.controller.js";
import { authmiddleware } from "../middleware/auth.js";

const messageRouter = express.Router();

messageRouter.use(authmiddleware);
messageRouter.get("/sidebar", getUsersForSidebar);
messageRouter.get("/:id", getMessages);
messageRouter.post("/send/:id", sendMessage);
messageRouter.put("/edit/:messageId", editMessage);
messageRouter.delete("/delete/:messageId", deleteMessage);
messageRouter.put(
    "/:messageId/react",
    reactToMessage
);

export default messageRouter;
