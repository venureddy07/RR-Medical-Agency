import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Building2, ShieldCheck, ClipboardCheck, Truck, 
  Search, BellRing, PackageCheck, Send, Phone, Mail, MapPin, CheckCircle
} from 'lucide-react';
import { motion } from 'framer-motion';
import Navbar from '../../components/layout/Navbar.jsx';
import useAuth from '../../hooks/useAuth.js';
import contactService from '../../services/contactService.js';

export const LandingPage = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [contactForm, setContactForm] = useState({
    name: '', businessName: '', phone: '', email: '', message: ''
  });
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const handlePortalRedirect = () => {
    if (user?.role === 'USER') {
      navigate('/user/home');
    } else {
      navigate('/admin/dashboard');
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError('');
    try {
      await contactService.submitMessage(contactForm);
      setFormSubmitted(true);
    } catch (err) {
      console.error(err);
      setSubmitError(err.response?.data?.message || err.message || 'Failed to submit contact request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] min-h-screen text-slate-600 font-sans" id="home">
      
      {/* Top Info Bar */}
      <div className="bg-[#EFF6FF] border-b border-slate-200/50 py-2.5 text-xs text-slate-600 font-medium">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-5">
            <span className="flex items-center gap-1.5 hover:text-blue-600 transition-colors">
              <Phone className="h-3.5 w-3.5 text-blue-600" />
              +91  7382104124
            </span>
            <span className="flex items-center gap-1.5 hover:text-blue-600 transition-colors">
              <Mail className="h-3.5 w-3.5 text-blue-600" />
               rrmedicalagency24@gmail.com

            </span>
          </div>
          <div className="flex items-center gap-1.5 hover:text-blue-600 transition-colors sm:ml-auto">
            <MapPin className="h-3.5 w-3.5 text-blue-600" />
            <span>RR Medical Agency, Nandyal, Andhra Pradesh.</span>
          </div>
        </div>
      </div>

      {/* Sticky Navbar */}
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden bg-gradient-to-b from-[#EFF6FF]/60 via-[#F8FAFC] to-[#F8FAFC]">
        {/* Subtle grid and decorative circles */}
        <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(to_right,#000_1px,transparent_1px),linear-gradient(to_bottom,#000_1px,transparent_1px)] bg-[size:3rem_3rem]"></div>
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-blue-400/10 blur-3xl"></div>
        <div className="absolute -left-20 top-40 w-80 h-80 rounded-full bg-blue-300/10 blur-3xl"></div>
        
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            
            {/* Hero Left Content */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="space-y-6 text-left"
            >
              <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-blue-600 shadow-sm">
                B2B Wholesale Portal
              </span>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 leading-tight">
                Reliable Wholesale <br />
                <span className="text-blue-600 bg-gradient-to-r from-blue-600 to-blue-500 bg-clip-text text-transparent">Medical Distribution</span>
              </h1>
              <p className="text-sm md:text-base text-slate-500 max-w-lg leading-relaxed">
                Refill medical inventory, manage drug lots, and optimize supply lines. Connecting certified manufacturers to verified pharmacies, medical stores, and corporate hospitals.
              </p>
              
              <div className="flex flex-wrap gap-4 pt-2">
                {isAuthenticated ? (
                  <button 
                    onClick={handlePortalRedirect}
                    className="rounded-full bg-blue-600 px-6 py-3.5 text-xs font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 hover:shadow-blue-600/30 hover:-translate-y-0.5 transition-all"
                  >
                    Go to Your Portal
                  </button>
                ) : (
                  <>
                    <Link 
                      to="/request-account"
                      className="rounded-full bg-blue-600 px-6 py-3.5 text-xs font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 hover:shadow-blue-600/30 hover:-translate-y-0.5 transition-all"
                    >
                      Request Business Account
                    </Link>
                    <Link 
                      to="/login"
                      className="rounded-full border border-blue-600/50 bg-white px-6 py-3.5 text-xs font-bold text-blue-600 hover:bg-blue-50 hover:-translate-y-0.5 transition-all"
                    >
                      Login to Portal
                    </Link>
                  </>
                )}
              </div>

              {/* Trust Badges */}
              <div className="flex flex-wrap items-center gap-5 pt-6 border-t border-slate-200/50">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <CheckCircle className="h-4.5 w-4.5 text-blue-650" /> Verified Suppliers
                </span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <CheckCircle className="h-4.5 w-4.5 text-blue-650" /> Timely Delivery
                </span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <CheckCircle className="h-4.5 w-4.5 text-blue-650" /> Quality Assured
                </span>
              </div>
            </motion.div>

            {/* Hero Right Visuals */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="relative flex justify-center"
            >
              {/* Floating Card Design */}
              <div className="relative w-full max-w-md bg-white border border-slate-200/60 overflow-hidden shadow-xl rounded-2xl flex flex-col justify-center items-center text-center p-8 transition-transform hover:-translate-y-1 duration-300">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 to-blue-400"></div>
                
                <div className="h-14 w-14 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 mb-5 shadow-sm">
                  <Building2 className="h-7 w-7" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">RR Medical Agency</h3>
                <p className="text-xs text-slate-500 max-w-xs mb-5 leading-relaxed">
                  Advanced pharmaceutical wholesale distributor operating with FEFO batching and Dijkstra-routed logistics.
                </p>
                <div className="flex gap-2.5 text-[10px] font-bold">
                  <span className="bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-lg text-slate-600">Min Heap FEFO</span>
                  <span className="bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-lg text-slate-600">Dijkstra Routing</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="py-20 bg-white border-y border-slate-200/50" id="about">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">About Us</span>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">About RR Medical Agency</h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              We are a dedicated B2B wholesale pharmaceutical distributor. We supply registered retail medical stores, chemists, pharmacies, and corporate hospitals with bulk medicines.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div className="space-y-6">
              <h3 className="text-2xl font-bold text-slate-900">Licensed B2B Pharmaceutical Refills</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Operating with comprehensive logistics and real-time inventory tools, we ensure a smooth pipeline for bulk drug supply. We enforce verification limits so only certified healthcare institutions can browse and place wholesale orders.
              </p>
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-600 font-medium">Verify GST and Drug License credentials instantly.</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-600 font-medium">Optimized delivery routes using coordinate geometry.</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-600 font-medium">FEFO min-heaps to automatically prevent stock wastage.</p>
                </div>
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200/50 rounded-2xl p-8 space-y-4">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Core Values</p>
              <h4 className="text-lg font-bold text-slate-800">Reliability, Accuracy & Verification</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pharmacies require consistent and verified supply chains. We match this with manual order checks, strict verification, transparent delivery status logs, and robust audit trails.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="py-20 bg-[#F8FAFC]" id="why-choose-us">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Core Benefits</span>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 font-sans">Why Choose RR Medical?</h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              We leverage algorithms to keep inventory flowing and routing times minimal.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Verification */}
            <div className="p-6 border border-slate-200/55 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 flex mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h4 className="text-base font-bold mb-2 text-slate-900">Strict Verification</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Only licensed pharmacies and hospitals with verified drug licenses and GST details can register and access our wholesale catalogue.
              </p>
            </div>

            {/* FEFO */}
            <div className="p-6 border border-slate-200/55 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 flex mb-4">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <h4 className="text-base font-bold mb-2 text-slate-900">FEFO Batch Management</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Our in-house inventory system uses First-Expiry First-Out logic, prioritizing the earliest expiring batches for allocations.
              </p>
            </div>

            {/* Logistics */}
            <div className="p-6 border border-slate-200/55 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 flex mb-4">
                <Truck className="h-5 w-5" />
              </div>
              <h4 className="text-base font-bold mb-2 text-slate-900">Optimized Deliveries</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Using Dijkstra's algorithm over our network coordinates, we calculate and dispatch orders through the shortest possible routes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="py-20 bg-white border-y border-slate-200/50" id="services">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Our Services</span>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 font-sans">Wholesale Distribution Services</h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              Complete end-to-end B2B solutions for stock refills, bulk ordering, and tracking.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: 'Bulk Medicine Supply', desc: 'Sourcing bulk lots directly from certified manufacturers.', icon: PackageCheck, color: 'text-blue-600 bg-blue-50 border-blue-100' },
              { title: 'Trie Search Autocomplete', desc: 'Search and find medicines in milliseconds using prefix tries.', icon: Search, color: 'text-purple-650 bg-purple-50 border-purple-100' },
              { title: 'Expiry Monitoring', desc: 'Real-time alert engine keeping stock safe from expired waste.', icon: BellRing, color: 'text-rose-650 bg-rose-50 border-rose-100' },
              { title: 'Automated FEFO', desc: 'Instant batch allocation to optimize stock depletion.', icon: ClipboardCheck, color: 'text-emerald-700 bg-emerald-50 border-emerald-100' },
            ].map((srv, idx) => {
              const Icon = srv.icon;
              return (
                <div key={idx} className="p-6 bg-[#F8FAFC] border border-slate-200/50 rounded-xl hover:shadow-lg transition-all hover:-translate-y-0.5 duration-300">
                  <div className={`h-11 w-11 items-center justify-center rounded-xl flex mb-4 border shadow-sm ${srv.color}`}>
                    <Icon className="h-5.5 w-5.5" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm mb-2">{srv.title}</h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{srv.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-20 bg-[#F8FAFC]" id="contact">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-12">
            
            {/* Info details */}
            <div className="space-y-6">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Contact Us</span>
              <h2 className="text-3xl font-bold text-slate-900">Get In Touch</h2>
              <p className="text-slate-500 text-sm leading-relaxed">
                Have questions about registration or wholesale terms? Reach out to our billing and distribution office.
              </p>
              
              <div className="space-y-4 pt-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-blue-600 shadow-sm">
                    <Phone className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Call Us</p>
                    <p className="text-sm font-bold text-slate-800">+91  7382104124</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-blue-600 shadow-sm">
                    <Mail className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Email Address</p>
                    <p className="text-sm font-bold text-slate-800"> rrmedicalagency24@gmail.com
</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-blue-600 shadow-sm">
                    <MapPin className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Distribution Warehouse</p>
                    <p className="text-sm font-bold text-slate-800">
                      RR Medical Agency,<br />Ground Floor 29/178-5B-3-A-1,
                      <br />SBI Colony, Nandyal, Andhra Pradesh.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Form Container */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Contact Business Support</h3>
              {formSubmitted ? (
                <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 px-4 py-8 rounded-xl text-center space-y-3">
                  <p className="font-bold text-sm">Your message has been submitted successfully.</p>
                  <p className="text-xs">Our team will contact you shortly.</p>
                  <button 
                    onClick={() => {
                      setFormSubmitted(false);
                      setContactForm({ name: '', businessName: '', phone: '', email: '', message: '' });
                    }} 
                    className="mt-4 bg-emerald-600 text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-emerald-700 transition-colors shadow"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  {submitError && (
                    <div className="bg-red-50 border border-red-150 text-red-700 text-xs font-bold px-3 py-2 rounded-xl">
                      {submitError}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Your Name</label>
                      <input 
                        type="text" 
                        required
                        value={contactForm.name}
                        onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Business Name</label>
                      <input 
                        type="text" 
                        required
                        value={contactForm.businessName}
                        onChange={(e) => setContactForm({ ...contactForm, businessName: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Phone Number</label>
                      <input 
                        type="text" 
                        required
                        value={contactForm.phone}
                        onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Email Address</label>
                      <input 
                        type="email" 
                        required
                        value={contactForm.email}
                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 text-slate-800 font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Message</label>
                    <textarea 
                      rows="4"
                      required
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 text-slate-800 resize-none font-semibold"
                    ></textarea>
                  </div>

                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-full text-xs font-bold shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                  >
                    <Send className="h-4 w-4" /> {isSubmitting ? 'Submitting...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-12 border-t border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <span className="text-lg font-bold tracking-tight text-white">RR MEDICAL AGENCY</span>
              <p className="text-xs text-slate-450 leading-relaxed">
                Wholesale Medical Distribution & Order Management
              </p>
              <p className="text-[10px] text-slate-550 leading-relaxed font-mono">
                Academic project demonstrating manual implementation of tries, priority heaps, queues, and Dijkstra routing graphs.
              </p>
            </div>
            
            <div className="space-y-4">
              <span className="text-xs font-bold text-white uppercase tracking-wider">Quick Links</span>
              <div className="flex flex-col gap-2.5 text-xs">
                <a href="#home" className="hover:text-white transition-colors">Home</a>
                <a href="#about" className="hover:text-white transition-colors">About</a>
                <a href="#services" className="hover:text-white transition-colors">Services</a>
                <Link to="/login" className="hover:text-white transition-colors">Business Login</Link>
                <Link to="/request-account" className="hover:text-white transition-colors">Request B2B Account</Link>
              </div>
            </div>

            <div className="space-y-4">
              <span className="text-xs font-bold text-white uppercase tracking-wider">Contact details</span>
              <p className="text-xs">Phone: +91  7382104124</p>
              <p className="text-xs font-semibold">Email:  rrmedicalagency24@gmail.com
</p>
              <p className="text-xs leading-relaxed">Address: RR Medical Agency, Nandyal, Andhra Pradesh.</p>
            </div>
          </div>

          <div className="border-t border-slate-800/80 mt-8 pt-6 text-center text-xs text-slate-500 font-mono">
            © 2026 RR Medical Agency. All rights reserved. 
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
