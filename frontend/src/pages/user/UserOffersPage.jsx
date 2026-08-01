import React, { useEffect, useState } from 'react';
import { Gift, Calendar, Award, ShieldCheck, HelpCircle } from 'lucide-react';
import offerService from '../../services/offerService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import useToast from '../../hooks/useToast.js';

export const UserOffersPage = () => {
  const { showToast } = useToast();
  const [activeOffers, setActiveOffers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchActiveOffers = async () => {
    try {
      setIsLoading(true);
      const data = await offerService.getActiveOffers();
      setActiveOffers(data);
    } catch (e) {
      showToast('Failed to load active promotions.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveOffers();
  }, []);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slideup">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Gift className="h-7 w-7 text-emerald-600 animate-bounce" />
            <span>Active Agency Offers & Campaigns</span>
          </h1>
          <p className="text-xs text-slate-500">Discover current distribution promotions and complimentary deals available for your account.</p>
        </div>
        <button
          onClick={fetchActiveOffers}
          className="text-xs font-semibold bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors shadow-sm self-start"
        >
          Refresh Offers
        </button>
      </div>

      {activeOffers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-16 text-center shadow-sm">
          <Gift className="h-12 w-12 text-slate-350 mx-auto mb-4" />
          <h3 className="text-sm font-bold text-slate-600">No Active Promotions</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">There are no active B2B campaigns matching your criteria at this moment. Please check back later.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeOffers.map((offer) => {
            const isBuyGet = offer.rule_type === 'BUY_X_GET_Y_FREE';
            const isSpendGet = offer.rule_type === 'SPEND_X_GET_Y_FREE';
            const isCustom = offer.rule_type === 'CUSTOM';

            return (
              <div 
                key={offer.offer_config_id}
                className="bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl shadow-sm hover:shadow-md p-6 flex flex-col justify-between transition-all duration-300 transform hover:-translate-y-0.5 relative overflow-hidden group"
              >
                {/* Visual badge top right */}
                <div className="absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 bg-emerald-50 rounded-full group-hover:bg-emerald-100 transition-colors -z-0" />
                
                <div className="space-y-4 relative z-10">
                  {/* Title & Icon Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                      <Award className="h-5 w-5" />
                    </div>
                    <span className="text-[9px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-emerald-100/75 text-emerald-800 border border-emerald-200/50">
                      {offer.rule_type?.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Campaign Title */}
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-800 line-clamp-2 leading-snug">{offer.title}</h3>
                    <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        Validity: {offer.start_date ? formatDate(offer.start_date).split(',')[0] : 'Open-ended'} to {offer.end_date ? formatDate(offer.end_date).split(',')[0] : 'Expiry Date N/A'}
                      </span>
                    </p>
                  </div>

                  {/* Offer Summary Matrix */}
                  <div className="bg-slate-50 border border-slate-150 rounded-xl p-3.5 space-y-2.5 text-[11px] font-semibold text-slate-600">
                    {isBuyGet && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400">Required Quantity</span>
                          <span className="font-bold text-slate-800">{offer.buy_qty} Packs of {offer.buy_medicine_name}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-emerald-750">
                          <span>Complimentary Medicine</span>
                          <span className="font-bold">{offer.free_qty} Packs of {offer.free_medicine_name}</span>
                        </div>
                      </>
                    )}

                    {isSpendGet && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400">Required Spend</span>
                          <span className="font-bold text-slate-800">{formatCurrency(offer.spend_amount)}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-emerald-750">
                          <span>Complimentary Medicine</span>
                          <span className="font-bold">{offer.free_qty} Packs of {offer.free_medicine_name}</span>
                        </div>
                      </>
                    )}

                    {isCustom && (
                      <div className="space-y-1">
                        <span className="text-slate-400 block">Custom Rule Detail:</span>
                        <span className="font-bold text-slate-700">{offer.description || 'Exclusive custom promotional campaign for premium clients.'}</span>
                        <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-emerald-750">
                          <span>Gift Details</span>
                          <span className="font-bold">{offer.free_qty} Packs of {offer.free_medicine_name} FREE</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Eligibility Statement */}
                  <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3 flex items-start gap-2 text-[10.5px] leading-normal text-emerald-800 font-medium">
                    <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Eligibility & Application Rules</p>
                      <p className="text-emerald-700/90 mt-0.5">
                        {isBuyGet && `Purchase ${offer.buy_qty} packs or more of ${offer.buy_medicine_name} to qualify. The promotional items will be added upon manager approval.`}
                        {isSpendGet && `Add products to your cart with a total order value of at least ${formatCurrency(offer.spend_amount)} (excluding tax) to unlock this gift.`}
                        {isCustom && (offer.customer_type === 'All Customers' ? 'Available to all registered business partners.' : `Exclusive matching campaign config: ${offer.customer_type}.`)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                  <span className="flex items-center gap-1">
                    <HelpCircle className="h-3.5 w-3.5 text-slate-300" />
                    B2B Promo Campaign
                  </span>
                  <span className="text-slate-500">Priority Tier {offer.priority || 1}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default UserOffersPage;
