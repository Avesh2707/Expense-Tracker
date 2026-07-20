import incomeModel from "../models/incomeModel";

// add income
export async function addIncome(req, res) {
    const userId = req.user._id;
    const { description, amount, category, date } = req.body;
    
    try {
        if (!description || !amount || !category || !date) {
            return res.status(400).json({ 
                success: false,
                message: "All fields are required" });
        }
    }

    catch (error) {
        console.error(error);
        res.status(500).json({ 
            success: false,
            message: "Server Error" });
    }
}
