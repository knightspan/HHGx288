/** Links to a video page only. We never embed a third party's player, so opening a project page tells nobody you were there. */
export const videoHost = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "the video site"; } };
