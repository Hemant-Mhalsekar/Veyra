import { LostPage } from "@/components/not-found";
import { ShopFrame } from "@/components/shop-frame";

/** For addresses that belong to nothing at all. */
export default function NotFound() {
  return <ShopFrame><LostPage /></ShopFrame>;
}
