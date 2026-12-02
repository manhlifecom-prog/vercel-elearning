export const VCB_RATE_SOURCE =
  "https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx";
export function parseVcbUsdQuote(xml: string, now = Date.now()) {
  const row = xml.match(/<Exrate\b[^>]*CurrencyCode="USD"[^>]*\/>/)?.[0];
  const rate = Number(
    row?.match(/\bSell="([\d,.]+)"/)?.[1].replaceAll(",", ""),
  );
  const time = xml.match(/<DateTime>(.*?)<\/DateTime>/)?.[1];
  const match = time?.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):(\d{2}) (AM|PM)$/,
  );
  if (!match || !Number.isFinite(rate) || rate < 10000 || rate > 100000)
    throw new Error(
      "Chưa đọc được tỷ giá USD/VND từ ngân hàng. Vui lòng thử lại sau.",
    );
  const hour = (Number(match[4]) % 12) + (match[7] === "PM" ? 12 : 0);
  const asOf = `${match[3]}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}T${String(hour).padStart(2, "0")}:${match[5]}:${match[6]}+07:00`;
  const stamp = Date.parse(asOf);
  if (
    !Number.isFinite(stamp) ||
    stamp > now + 86400000 ||
    now - stamp > 7 * 86400000
  )
    throw new Error("Tỷ giá ngân hàng chưa cập nhật. Vui lòng thử lại sau.");
  return { rate, asOf: new Date(stamp).toISOString(), source: VCB_RATE_SOURCE };
}
