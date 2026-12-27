// The starter kit pages. To add a link, paste it between the quotes after `link:`.
// An item without a link still shows, just with no button.
// To use a photo of your own instead of the drawing, put it in public/img/kit/ and change `img`.
export const KITTEN_KIT = {
  key: "kitten",
  path: "/kitten-kit",
  title: "Kitten starter kit",
  intro: "First time with a kitten? These 7 things cover the first few weeks.",
  tip: "Ask the foster which food and litter your kitten uses now. Start with the same ones, then switch slowly over a week or so.",
  groups: [
    {
      title: "Before they come home",
      items: [
        { id: "litter-box", name: "Litter box", pick: "Nyutu stainless steel litter box with lid", why: "Steel is easy to wipe clean and doesn't hold smells like plastic can. The lid helps keep the litter in.", img: "/img/kit/litter-box.svg", link: "https://link.amazon/B08wLTVPP" },
        { id: "litter", name: "Litter", pick: "Fresh News unscented paper litter", why: "Kittens like to taste things. Litter that doesn't clump is safer until they're about 4 months old.", img: "/img/kit/litter.svg", link: "https://link.amazon/B093WbdK6" },
        { id: "food", name: "Kitten food", pick: "Fancy Feast Kitten pate, variety pack", why: "Growing kittens need kitten food, not adult cat food. Wet food also helps them get enough water.", img: "/img/kit/food.svg", link: "https://link.amazon/B0dp5Nsj3" },
        { id: "carrier", name: "Carrier", pick: "Petmate Two Door Top Load, 24 inch", why: "It opens from the top, so you can lift a nervous kitten in and out. There's room to grow, too.", img: "/img/kit/carrier.svg", link: "https://link.amazon/B08M7UFyq" },
      ],
    },
    {
      title: "First week",
      items: [
        { id: "scratching-post", name: "Scratching post", pick: "SmartCat Ultimate Scratching Post, 32 inch", why: "Tall and steady, so it still works when they're grown. Put it next to the couch they're eyeing.", img: "/img/kit/post.svg", link: "https://link.amazon/B0bP96FZE" },
        { id: "toy", name: "A toy to chase", pick: "Cat Dancer Original", why: "Kittens need a few short play times a day. Put it away when you're done, since it's a wire.", img: "/img/kit/toy.svg", link: "https://link.amazon/B0fmZUL62" },
      ],
    },
    {
      title: "Nice to have",
      items: [
        { id: "brush", name: "Soft brush", pick: "KONG Cat ZoomGroom", why: "Soft rubber, so it's gentle. Kittens who get brushed early mind it less later.", img: "/img/kit/brush.svg", link: "https://link.amazon/B00XDGnge" },
      ],
    },
  ],
};

// The store's name for the link text, so people know where a link goes.
const STORES = [
  [/(^|\.)(amazon\.com|amzn\.to|a\.co|link\.amazon)$/, "Amazon"],
  [/(^|\.)chewy\.com$/, "Chewy"],
  [/(^|\.)petsmart\.com$/, "PetSmart"],
  [/(^|\.)petco\.com$/, "Petco"],
  [/(^|\.)target\.com$/, "Target"],
  [/(^|\.)walmart\.com$/, "Walmart"],
];
export function storeOf(link) {
  try {
    const host = new URL(link).hostname;
    return STORES.find(([re]) => re.test(host))?.[1] || null;
  } catch {
    return null;
  }
}
