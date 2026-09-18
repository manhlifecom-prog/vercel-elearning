import { redirect } from "next/navigation";

const BIMAT_MISSING_PAGE_URL =
  "https://bimat.thayvinhtoan.vn/?utm_source=onthi.thayvinhtoan.vn&utm_medium=404_redirect&utm_campaign=missing_page&utm_content=elearning_not_found";

export default function NotFound() {
  redirect(BIMAT_MISSING_PAGE_URL);
}
