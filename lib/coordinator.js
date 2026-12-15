// Fosters whose "Message" phone number goes to the foster coordinator instead of them.
// To add a foster: open their page on the site and copy the part after /foster/ in the link.
export const COORDINATOR = { name: "Suzanne", role: "the foster coordinator" };

const COORDINATED_FOSTER_IDS = [
  // Pei's accounts (cativy999@hotmail.com, ivoryivy333@gmail.com) go here.
];

export const usesCoordinator = (fosterId) => COORDINATED_FOSTER_IDS.includes(fosterId);
