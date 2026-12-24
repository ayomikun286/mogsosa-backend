import multer from "multer";

const handleUploadErrors = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
                success: false,
                message: "File is too large. Please upload a smaller file.",
            });
        }

        return res.status(400).json({
            success: false,
            message: err.message,
        });
    }

    next(err);
};

export default handleUploadErrors;