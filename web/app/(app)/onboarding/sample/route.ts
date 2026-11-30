import { NextResponse } from 'next/server';

/**
 * The catalogue template.
 *
 * Header order matches what the importer accepts; the rows are deliberately
 * realistic (Rwandan products, RWF, a pack size, an optional URL) so people can
 * see what a usable file looks like instead of guessing.
 */
const SAMPLE = `title,price,currency,brand,sku,gtin,pack_size,url
Samsung Galaxy A15 128GB Black,200000,RWF,Samsung,SM-A155-BLK,,1 pc,https://your-shop.rw/product/galaxy-a15
Coca-Cola 500ml,1200,RWF,Coca-Cola,CC-500,,1 bottle,https://your-shop.rw/product/coca-cola-500ml
Rice 1kg Premium,1500,RWF,Kabuye,RICE-1KG,,1 kg,https://your-shop.rw/product/rice-1kg
LED Bulb 7W Cool White,3500,RWF,Sahasra,SAH-LED-7W,,1 pc,https://your-shop.rw/product/led-7w
`;

export function GET(): NextResponse {
  return new NextResponse(SAMPLE, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="marketlens-catalogue-sample.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
