// Paste into the question's "Add JavaScript" editor in Qualtrics.
// Requires an Embedded Data field named "saveCanvas" in the Survey Flow,
// placed ABOVE the block containing this question.

Qualtrics.SurveyEngine.addOnload(function () {
    var q = this;
    var savedFileId = "";

    // OPTIONAL: require participants to click Save before they can continue.
    // Delete this line if you don't want that.
    q.disableNextButton();

    window.addEventListener("message", function (event) {
        // Optional but recommended: only accept messages from where you host the app.
        // if (event.origin !== "https://your-username.github.io") return;

        if (!event.data) return;

        if (event.data.type === "DRAWING_SAVED") {
            savedFileId = event.data.fileId;
            Qualtrics.SurveyEngine.setJSEmbeddedData("saveCanvas", savedFileId);
            console.log("saveCanvas set to Drive file ID:", savedFileId);
            q.enableNextButton();
        }

        if (event.data.type === "DRAWING_SAVE_FAILED") {
            console.error("Drawing upload failed:", event.data.error);
            // Don't trap participants if the upload keeps failing:
            q.enableNextButton();
        }
    }, false);
});