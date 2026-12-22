import React from 'react';
import { ShoppingBag } from 'lucide-react';
import type { ShopProduct } from '../types';
import { resolveImageUrl } from '../lib/mediaAssets';
import { formatFCFA } from '../lib/format';

interface ShopViewProps {
  products: ShopProduct[];
  onAddToCart: (product: ShopProduct, format: 'Physical' | 'Digital') => void;
}

export const ShopView: React.FC<ShopViewProps> = ({ products, onAddToCart }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#c62828] dark:text-[#f2be22]">
          Boutique Officielle
        </p>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
          Éditions & Ressources Spirit Fire
        </h1>
        <p className="text-base text-[#5c4f47] dark:text-[#b8aaa0]">
          Chaque commande soutient les projets musicaux et les actions solidaires du ministère.
        </p>
      </header>

      {products.length === 0 ? (
        <div className="rounded-2xl bg-[#f3ede4] dark:bg-[#171412] p-14 text-center space-y-2">
          <ShoppingBag className="w-9 h-9 mx-auto text-[#c62828] dark:text-[#f2be22]" />
          <p className="text-sm text-[#5c4f47] dark:text-[#a8988d]">
            Aucun article n’est actuellement disponible dans la boutique.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {products.map((product) => {
            const outOfStock = product.stock <= 0;
            return (
              <article
                key={product.id}
                className="flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#171412] border border-[#e6ddd2] dark:border-[#26201c]"
              >
                <div className="aspect-square bg-[#1a1614]">
                  <img
                    src={resolveImageUrl(product.image, 'album')}
                    alt={product.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#6e5f56] dark:text-[#a8988d]">
                      {product.subtitle || product.category}
                    </p>
                    <h2 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                      {product.title}
                    </h2>
                    <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
                      {product.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#efe7dc] dark:border-[#241f1c]">
                    <div className="flex items-baseline justify-between tabular-nums">
                      <span className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec]">
                        {formatFCFA(product.price)}
                      </span>
                      <span className={`text-xs font-semibold ${outOfStock ? 'text-[#c62828]' : 'text-[#1b7f46] dark:text-[#4ade80]'}`}>
                        {outOfStock ? 'Rupture de stock' : `${product.stock} en stock`}
                      </span>
                    </div>
                    <button
                      onClick={() => onAddToCart(product, 'Physical')}
                      disabled={outOfStock}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{outOfStock ? 'Indisponible' : 'Ajouter au panier'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
