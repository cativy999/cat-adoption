// Fosters whose "Message" phone number goes to the foster coordinator instead of them.
// To add a foster: open their page on the site and copy the part after /foster/ in the link.
export const COORDINATOR = { name: "Suzanne", role: "the foster coordinator" };

const COORDINATED_FOSTER_IDS = [
  "15d682fc-7f15-4b23-b241-eed46fd34151", // Pei (ivoryivy333@gmail.com)
];

export const usesCoordinator = (fosterId) => COORDINATED_FOSTER_IDS.includes(fosterId);
