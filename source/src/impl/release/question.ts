export type Answer = "no" | "yes";
export const ANSWERS: readonly {
    readonly id: Answer;
    readonly text: string;
}[] = [{ id: "no", text: "No" }, { id: "yes", text: "Yes" }];
export const TEST_ONLY_QUESTION: {
    onTile352: boolean;
    yesFirst: boolean;
    backRuns: boolean;
} = { onTile352: false, yesFirst: false, backRuns: false };
export class Question {
    choice: Answer = TEST_ONLY_QUESTION.yesFirst ? "yes" : "no";
    constructor(readonly title: string, readonly line = "") { }
    press(key: "up" | "down" | "left" | "right" | "choose" | "back"): Answer | null {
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
