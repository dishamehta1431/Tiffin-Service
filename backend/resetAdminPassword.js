
import bcrypt from "bcryptjs";
import { db } from "./config/db.js";

const resetPassword = async () => {
    try {
        const email = "disha.test@example.com";

        // Apna naya password yahan enter karo
        const newPassword = "Disha@1431";

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        const [result] = await db.query(
            "UPDATE users SET password = ? WHERE email = ?",
            [hashedPassword, email]
        );

        if (result.affectedRows > 0) {
            console.log("Admin password updated successfully!");
        } else {
            console.log("Admin account not found!");
        }

        await db.end();

    } catch (error) {
        console.log("Password reset failed:", error.message);
        await db.end();
    }
};

resetPassword();
