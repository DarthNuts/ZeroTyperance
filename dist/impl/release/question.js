export const ANSWERS = [{ id: "no", text: "No" }, { id: "yes", text: "Yes" }];
export const TEST_ONLY_QUESTION = { onTile352: false, yesFirst: false, backRuns: false };
export class Question {
    title;
    line;
    choice = TEST_ONLY_QUESTION.yesFirst ? "yes" : "no";
    constructor(title, line = "") {
        this.title = title;
        this.line = line;
    }
    press(key) {
        if (key === "left") {
            this.choice = "no";
            return null;
        }
        if (key === "right") {
            this.choice = "yes";
            return null;
        }
        if (key === "back")
            return TEST_ONLY_QUESTION.backRuns ? "yes" : "no";
        if (key === "choose")
            return this.choice;
        return null;
    }
}
