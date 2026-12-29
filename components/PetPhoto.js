"use client";
import { useState } from "react";
import { smallPhoto } from "@/lib/photos";

// A pet photo for cards and thumbnails: loads the small copy, or the original if that fails.
export default function PetPhoto({ src, alt = "", ...rest }) {
  const [failed, setFailed] = useState(null);
  const small = smallPhoto(src);
  return <img {...rest} src={failed === src ? src : small} alt={alt} onError={() => small !== src && setFailed(src)} />;
}
