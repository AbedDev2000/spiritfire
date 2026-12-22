import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem } from '../types';
import { resolveImageUrl } from '../lib/mediaAssets';
import { formatFCFA } from '../lib/format';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: (customerName: string, customerEmail: string) => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onCheckout,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const total = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setLoading(true);
    try {
      await onCheckout(customerName, customerEmail);
      setCustomerName('');
      setCustomerEmail('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end" onClick={onClose}>
      <aside
        className="w-full max-w-md bg-white dark:bg-[#161311] h-full flex flex-col shadow-2xl border-l border-[#e6ddd2] dark:border-[#2a2420]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#e6ddd2] dark:border-[#2a2420] flex items-center justify-between">
          <h2 className="font-headline text-xl font-bold text-[#1f1916] dark:text-[#f7f2ec] inline-flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#c62828] dark:text-[#f2be22]" />
            <span>Votre Panier</span>
          </h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg hover:bg-[#f2ebe1] dark:hover:bg-[#241f1c]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <p className="text-sm text-[#6e5f56] dark:text-[#a8988d] text-center py-12">
              Votre panier est vide.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.product.id}
                className="flex gap-3 p-3 rounded-xl bg-[#f7f2ea] dark:bg-[#1e1a17]"
              >
                <img
                  src={resolveImageUrl(item.product.image, 'album')}
                  alt={item.product.title}
                  className="w-16 h-16 rounded-lg object-cover shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="font-semibold text-sm text-[#1f1916] dark:text-[#f7f2ec] truncate">
                    {item.product.title}
                  </p>
                  <p className="text-xs font-bold text-[#c62828] dark:text-[#f2be22] tabular-nums">
                    {formatFCFA(item.product.price * item.quantity)}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => onUpdateQty(item.product.id, -1)}
                      className="w-6 h-6 rounded bg-white dark:bg-[#141110] inline-flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-bold tabular-nums w-5 text-center">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => onUpdateQty(item.product.id, 1)}
                      className="w-6 h-6 rounded bg-white dark:bg-[#141110] inline-flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onRemove(item.product.id)}
                      className="ml-auto text-[#8a796e] hover:text-[#c62828]"
                      aria-label="Retirer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <form onSubmit={handleSubmit} className="p-6 border-t border-[#e6ddd2] dark:border-[#2a2420] space-y-3">
            <div className="flex items-baseline justify-between font-headline">
              <span className="text-sm font-semibold text-[#5c4f47] dark:text-[#b8aaa0]">Total</span>
              <span className="text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] tabular-nums">
                {formatFCFA(total)}
              </span>
            </div>
            <input
              type="text"
              placeholder="Votre nom"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm"
            />
            <input
              type="email"
              placeholder="Votre e-mail"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-60"
            >
              {loading ? 'Validation...' : 'Confirmer la commande'}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
};
