'use client';
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShoppingBag, Star, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { Product } from '@/types';
import { formatPrice } from '@/lib/currency';
import { ProductReviews } from '@/components/ProductReviews';
import { Footer } from '@/components/Footer';
import { getProductSizeStock } from '@/lib/inventory';
import { NotifyMeForm } from '@/components/NotifyMeForm';

interface QuickViewModalProps {
  product: Product | null;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onClose: () => void;
  onOrder?: (product: Product, size: string) => void;
  onAddToCart?: (product: Product, size: string) => void;
  onOpenLogin?: () => void;
}

const versionImage = (url: string, version?: string) =>
  version ? `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(version)}` : url;

export const QuickViewModal: React.FC<QuickViewModalProps> = ({ product, products = [], onSelectProduct, onClose, onOrder, onOpenLogin, onAddToCart }) => {
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [selectedSize, setSelectedSize] = useState<string>(product?.sizes[0] || 'M');
  const [liveReviewStats, setLiveReviewStats] = useState<{ rating: number; count: number } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (product) {
      setActiveSide('front');
      setSelectedSize(product.sizes[0] || 'M');
      setLiveReviewStats(null);
      setSizeChartOpen(false);
      if (modalRef.current) modalRef.current.scrollTop = 0;
      
      // Prevent background body scroll when modal is open
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [product]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sizeChartOpen) {
        setSizeChartOpen(false);
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, sizeChartOpen]);

  if (!product) return null;

  const unavailable = !product.isComingSoon && product.stockCount <= 0;
  const selectedSizeStock = getProductSizeStock(product, selectedSize);
  const reviewCount = liveReviewStats?.count ?? product.reviewCount;
  const reviewRating = reviewCount > 0 ? (liveReviewStats?.rating ?? product.rating) : 0;

  const currentImage = versionImage(activeSide === 'front' ? product.frontImage : product.backImage, product.updatedAt);
  const suggestedProducts = products
    .filter(item => item.id !== product.id && !item.isComingSoon && item.stockCount > 0)
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
    .slice(0, 4);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#2D2926]/80 backdrop-blur-md transition-opacity"
          id="quickview-backdrop"
        />

        {/* Modal Container */}
        <motion.div
          key={product.id}
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          onAnimationComplete={() => { if (modalRef.current) modalRef.current.scrollTop = 0; }}
          ref={modalRef}
          className="relative z-10 flex h-[calc(100dvh-1.5rem)] max-h-[900px] w-[calc(100%-1.5rem)] max-w-6xl flex-col overflow-y-auto overscroll-contain rounded-2xl bg-[#FBFAF7] shadow-[0_28px_90px_rgba(20,18,16,0.32)] [scrollbar-color:#c9c1b6_transparent] sm:h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)]"
          id={`quickview-modal-${product.id}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`quickview-title-${product.id}`}
        >
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#D6CFC7] bg-[#FBFAF7]/95 px-4 backdrop-blur-md sm:h-16 sm:px-6 lg:px-8">
            <span className="hidden font-sans text-[9px] font-bold uppercase tracking-[.3em] text-[#8E8B82] sm:inline">Product details / Essentials</span>
            <a href="/" className="group absolute left-1/2 flex -translate-x-1/2 items-center" aria-label="Go to Above Apprl home">
              <img src="/images/logo.png" alt="Above Apprl" className="h-10 w-20 object-contain transition-transform duration-300 group-hover:scale-105 sm:h-12 sm:w-24" />
            </a>
          </header>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute right-3 top-3 z-30 rounded-full border border-[#D6CFC7] bg-[#FBFAF7]/90 p-2 text-[#2D2926] backdrop-blur-sm transition-all duration-200 hover:bg-[#2D2926] hover:text-[#F4F1EE]"
            title="Close Quick View"
            id="quickview-close-btn"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex min-h-[calc(100dvh-6rem)] flex-none flex-col bg-[#FBFAF7] md:flex-row md:overflow-hidden">
          {/* Left Column: Image Gallery & View Switcher */}
          <div className="group relative flex min-h-[42svh] w-full flex-col justify-between border-b border-[#D6CFC7] bg-[#E1DDD6] p-3 sm:min-h-[50svh] sm:p-7 md:min-h-0 md:w-[54%] md:border-b-0 md:border-r">
            {/* Top Badges */}
            <div className="pointer-events-none absolute left-5 top-5 z-20 flex flex-wrap items-center gap-1.5 sm:left-8 sm:top-7">
              {product.isNew && (
                <span className="px-2 py-0.5 bg-[#2D2926] text-[#F4F1EE] font-sans text-[9px] font-bold tracking-widest uppercase">
                  NEW
                </span>
              )}
              {product.isBestseller && (
                <span className="px-2 py-0.5 bg-[#5A5A40] text-[#F4F1EE] font-sans text-[9px] font-bold tracking-widest uppercase">
                  BESTSELLER
                </span>
              )}
              {product.isComingSoon && (
                <span className="px-2 py-0.5 bg-[#8E8B82] text-[#F4F1EE] font-sans text-[9px] font-bold tracking-widest uppercase">
                  COMING SOON
                </span>
              )}
            </div>

            {/* Main Image View */}
            <div className="relative my-auto flex aspect-[4/5] max-h-[48svh] w-full items-center justify-center overflow-hidden rounded-lg bg-white shadow-inner ring-1 ring-[#FBFAF7]/40 sm:max-h-[70svh] sm:rounded-xl md:max-h-none">
              <motion.img
                key={`${product.id}-${activeSide}`}
                src={currentImage}
                alt={product.name}
                decoding="async"
                referrerPolicy="no-referrer"
                initial={{ opacity: 0.8, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                className="h-full w-full scale-[0.88] object-contain object-center mix-blend-multiply transition-transform duration-500 group-hover:scale-[0.92]"
              />

              {product.isComingSoon && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#2D2926]/20 pointer-events-none">
                  <span className="px-3.5 py-1.5 bg-[#F4F1EE]/95 text-[#2D2926] text-[9px] font-sans font-bold uppercase tracking-widest shadow-lg">
                    COMING SOON
                  </span>
                </div>
              )}

              {/* Side Nav Arrows */}
              <button
                onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
                className="absolute left-3 rounded-full border border-white/20 bg-[#2D2926]/70 p-2.5 text-[#F4F1EE] backdrop-blur-sm transition-all hover:bg-[#2D2926]"
                title="Previous Image"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
                className="absolute right-3 rounded-full border border-white/20 bg-[#2D2926]/70 p-2.5 text-[#F4F1EE] backdrop-blur-sm transition-all hover:bg-[#2D2926]"
                title="Next Image"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Column: Details & Specs */}
          <div className="flex min-h-0 w-full flex-col justify-between overflow-visible p-5 sm:p-9 md:w-[46%] md:overflow-y-auto md:p-10 lg:p-14">
            <div className="space-y-6">
              {/* Header: Code & Category */}
              <div>
                <div className="mb-2 flex min-w-0 items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#8E8B82]">
                  <span className="min-w-0 truncate">Above Apprl / Essentials</span>
                  <span className="shrink-0">{product.code}</span>
                </div>
                <h2 id={`quickview-title-${product.id}`} className="font-cormorant text-4xl font-semibold leading-none tracking-tight text-[#2D2926] sm:text-[2.75rem]">
                  {product.name}
                </h2>

                {/* Rating & Stock Status */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < Math.round(reviewRating)
                            ? 'text-[#B85D3D] fill-[#B85D3D]'
                            : 'text-[#D6CFC7]'
                        }`}
                      />
                    ))}
                    <span className="text-xs font-sans font-bold text-[#2D2926] ml-1">
                      {reviewCount ? reviewRating.toFixed(1) : '—'}
                    </span>
                    <span className="text-xs font-sans text-[#8E8B82]">
                      ({reviewCount} review{reviewCount === 1 ? '' : 's'})
                    </span>
                  </div>
                </div>
              </div>

              {/* Price Display */}
              <div className="flex items-baseline gap-3 border-t border-[#D6CFC7]/80 pt-5">
                <span className="font-cormorant text-4xl font-semibold leading-none text-[#2D2926]">
                  {formatPrice(product.price)}
                </span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="font-sans text-sm text-[#8E8B82] line-through">
                    {formatPrice(product.originalPrice)}
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="max-w-md font-sans text-[13px] leading-6 text-[#5B554F]">
                {product.description}
              </p>

              {/* Specifications Pills */}
              <div className="grid grid-cols-2 divide-x divide-[#D6CFC7] border-y border-[#D6CFC7] py-4 text-xs font-sans">
                <div>
                  <span className="text-[#8E8B82] block text-[10px] uppercase tracking-wider">Fabric Quality</span>
                  <span className="mt-1 block font-medium text-[#2D2926]">{product.fabricDetails}</span>
                </div>
                <div>
                  <span className="text-[#8E8B82] block text-[10px] uppercase tracking-wider">Fit Type</span>
                  <span className="mt-1 block font-medium text-[#2D2926]">{product.fitType}</span>
                </div>
              </div>

              {/* Sizes Selection */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label className="block text-xs font-sans font-semibold uppercase tracking-wider text-[#2D2926]">
                    Available Sizes
                  </label>
                  <button
                    type="button"
                    onClick={() => setSizeChartOpen(true)}
                    className="border border-[#2D2926] px-2 py-1 font-sans text-[10px] font-bold uppercase tracking-wide text-[#2D2926] transition-colors hover:bg-[#2D2926] hover:text-[#F4F1EE]"
                    aria-label="Open size chart"
                  >
                    Size Chart
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      disabled={!product.isComingSoon && getProductSizeStock(product, size) <= 0}
                      onClick={() => setSelectedSize(size)}
                      className={`border px-3 py-1.5 text-xs font-sans font-medium uppercase transition-all ${!product.isComingSoon && getProductSizeStock(product, size) <= 0 ? 'cursor-not-allowed border-[#E5E0DA] text-[#AAA39A] line-through' : selectedSize === size ? 'border-[#2D2926] bg-[#2D2926] text-[#F4F1EE] shadow-sm' : 'border-[#D6CFC7] bg-transparent text-[#2D2926] hover:border-[#2D2926]'}`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {!product.isComingSoon && <ProductReviews productId={product.id} onOpenLogin={onOpenLogin} onStatsChange={setLiveReviewStats} />}
            </div>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-col gap-2 border-t border-[#D6CFC7] pt-6">
              {!unavailable && (product.isComingSoon || selectedSizeStock > 0) && <button onClick={() => onAddToCart?.(product, selectedSize)} className="w-full border border-[#2D2926] py-3.5 px-4 text-[#2D2926] font-sans text-xs font-black uppercase tracking-widest transition-colors hover:bg-[#EEEAE4]">ADD TO CART</button>}
              {unavailable && <NotifyMeForm productId={product.id} />}
              <button
                onClick={() => { if (!unavailable && (product.isComingSoon || selectedSizeStock > 0)) onOrder?.(product, selectedSize); }}
                disabled={unavailable || (!product.isComingSoon && selectedSizeStock <= 0)}
                className={`w-full py-3.5 px-4 text-[#F4F1EE] font-sans text-xs font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2 shadow-md group ${unavailable || (!product.isComingSoon && selectedSizeStock <= 0) ? 'bg-[#8E8B82] cursor-not-allowed' : 'bg-[#2D2926] hover:bg-[#5A5A40]'}`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{product.isComingSoon ? 'PRE-ORDER NOW' : selectedSizeStock <= 0 ? 'SIZE OUT OF STOCK' : 'ORDER NOW'}</span>
              </button>

              <div className="flex items-center justify-between gap-3 pt-2 text-[10px] uppercase tracking-wide text-[#8E8B82]">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Verified TikTok Seller Store</span>
                </span>
                <span>Fast Nationwide Shipping</span>
              </div>
            </div>
          </div>
          </div>

          {typeof document !== 'undefined' && createPortal(
            <AnimatePresence>
              {sizeChartOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#2D2926]/55 p-3 backdrop-blur-sm sm:p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="size-chart-title"
                onClick={() => setSizeChartOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  className="pointer-events-auto relative my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto overscroll-contain border border-[#D6CFC7] bg-[#FBFAF7] p-5 shadow-2xl sm:max-h-[calc(100dvh-2.5rem)] sm:p-8"
                  onClick={(event) => event.stopPropagation()}
                >
                <button
                  type="button"
                  onClick={() => setSizeChartOpen(false)}
                  className="absolute right-4 top-4 p-1 text-[#8E8B82] transition-colors hover:text-[#2D2926]"
                  aria-label="Close size chart"
                >
                  <X className="h-5 w-5" />
                </button>
                <p className="font-sans text-[10px] uppercase tracking-[.25em] text-[#8E8B82]">Above Apprl / Essentials</p>
                <h3 id="size-chart-title" className="mt-2 font-cormorant text-3xl font-semibold text-[#2D2926]">Size Chart</h3>
                <p className="mt-1 font-sans text-xs text-[#8E8B82]">Measurements are in inches. For the best fit, compare with a similar garment.</p>
                <div className="mt-6 overflow-x-auto">
                  <table className="w-full min-w-[390px] border-collapse text-left font-sans text-xs">
                    <thead>
                      <tr className="border-y border-[#D6CFC7] text-[10px] uppercase tracking-wider text-[#8E8B82]">
                        <th className="px-3 py-3 font-semibold">Size</th>
                        <th className="px-3 py-3 font-semibold">Chest</th>
                        <th className="px-3 py-3 font-semibold">Length</th>
                        <th className="px-3 py-3 font-semibold">Shoulder</th>
                        <th className="px-3 py-3 font-semibold">Sleeve</th>
                      </tr>
                    </thead>
                    <tbody>
                      {product.sizes.map((size) => {
                        const chart: Record<string, string[]> = {
                          S: ['19', '27', '17', '8'], M: ['20', '28', '18', '8.5'], L: ['21', '29', '19', '9'], XL: ['22', '30', '20', '9.5'], XXL: ['23', '31', '21', '10'],
                        };
                        const measurements = chart[size.toUpperCase()] ?? ['—', '—', '—', '—'];
                        return (
                          <tr key={size} className="border-b border-[#E5E0DA] text-[#2D2926]">
                            <th className="px-3 py-3 font-semibold">{size}</th>
                            {measurements.map((measurement, index) => <td key={`${size}-${index}`} className="px-3 py-3">{measurement}</td>)}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </motion.div>
              </motion.div>
              )}
            </AnimatePresence>,
            document.body
          )}

          {suggestedProducts.length > 0 && (
            <section className="border-t border-[#D6CFC7] bg-[#F4F1EC] px-5 py-12 sm:px-10 md:px-14 lg:px-20" aria-labelledby="suggested-products-title">
              <div className="mx-auto flex max-w-7xl items-end justify-between gap-4">
                <div>
                  <p className="font-sans text-[10px] font-bold uppercase tracking-[.28em] text-[#8E8B82]">Complete your edit</p>
                  <h3 id="suggested-products-title" className="mt-2 font-cormorant text-3xl font-semibold text-[#2D2926] sm:text-4xl">You may also like</h3>
                </div>
                <span className="hidden font-sans text-[10px] uppercase tracking-[.18em] text-[#8E8B82] sm:block">Curated for you</span>
              </div>
              <div className="mx-auto mt-7 grid max-w-7xl grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-6">
                {suggestedProducts.map(item => (
                  <button key={item.id} type="button" onClick={() => onSelectProduct?.(item)} className="group text-left">
                    <div className="relative aspect-[4/5] overflow-hidden border border-[#D6CFC7] bg-[#FBFAF7] shadow-[0_8px_24px_rgba(45,41,38,.05)]">
                      <img src={versionImage(item.frontImage, item.updatedAt)} alt={item.name} loading="lazy" className="h-full w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <p className="mt-3 truncate font-cormorant text-lg font-semibold text-[#2D2926] group-hover:text-[#8C6B42]">{item.name}</p>
                    <p className="mt-1 font-sans text-xs font-semibold text-[#641f2b]">{formatPrice(item.price)}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          <Footer totalPages={1} />
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

