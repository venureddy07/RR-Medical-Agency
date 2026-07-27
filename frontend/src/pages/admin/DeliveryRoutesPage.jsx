import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Truck, HelpCircle, Network, ArrowRight } from 'lucide-react';
import deliveryService from '../../services/deliveryService.js';

export const DeliveryRoutesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const destParam = searchParams.get('destination');

  const [nodes, setNodes] = useState([]);
  const [selectedDest, setSelectedDest] = useState(destParam || '');
  const [routeInfo, setRouteInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSolving, setIsSolving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchNodes = async () => {
      try {
        setIsLoading(true);
        const data = await deliveryService.getNodesAndEdges();
        // Ignore WAREHOUSE node from destination options
        setNodes(data.nodes.filter(n => n.node_type !== 'WAREHOUSE'));
      } catch (e) {
        console.error("Failed to load delivery nodes", e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchNodes();
  }, []);

  useEffect(() => {
    if (destParam) {
      setSelectedDest(destParam);
      handleSolve(destParam);
    }
  }, [destParam, nodes.length]);

  const handleSolve = async (destination) => {
    if (!destination) return;
    setError('');
    setIsSolving(true);
    try {
      const data = await deliveryService.solveRoute(destination);
      setRouteInfo(data);
    } catch (e) {
      console.error("Dijkstra solver failed", e);
      setError("Failed to solve route. Path is disconnected in delivery graph.");
    } finally {
      setIsSolving(false);
    }
  };

  const handleSelectChange = (e) => {
    const dest = e.target.value;
    setSelectedDest(dest);
    setSearchParams({ destination: dest });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slideup">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link 
          to="/admin/deliveries" 
          className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Optimal Route Solver</h1>
          <p className="text-xs text-slate-500 font-medium">DSA-based delivery network minimization mapping optimal logistics nodes.</p>
        </div>
      </div>

      {/* Solver Select Panel */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-500 mb-1">Target Customer Location Node</label>
          <select
            value={selectedDest}
            onChange={handleSelectChange}
            disabled={isLoading}
            className="w-full border border-slate-300 rounded-xl px-3 py-3 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
          >
            <option value="">Select B2B client node...</option>
            {nodes.map(n => (
              <option key={n.node_id} value={n.node_name}>{n.node_name} ({n.node_type})</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => handleSolve(selectedDest)}
          disabled={isSolving || !selectedDest}
          className="w-full bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow disabled:opacity-50"
        >
          {isSolving ? 'Running Dijkstra...' : 'Solve Shortest Path'}
        </button>
      </div>

      {error && (
        <div className="bg-danger/10 border border-danger/20 text-danger p-4 rounded-xl text-xs font-semibold text-center">
          {error}
        </div>
      )}

      {/* Solver Results */}
      {routeInfo && !isSolving && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Solution details */}
          <div className="md:col-span-2 bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Shortest Route Solution</h3>
              <span className="inline-block rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold px-2 py-0.5 text-[9px] uppercase tracking-wider">
                {routeInfo.algorithmUsed}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                <span className="text-slate-400 block mb-0.5">Starting Warehouse</span>
                <span className="font-bold text-slate-700">{routeInfo.startLocation}</span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                <span className="text-slate-400 block mb-0.5">Shortest Road Distance</span>
                <span className="font-extrabold text-brand-accent text-sm">{routeInfo.shortestDistance} KM</span>
              </div>
            </div>

            {/* Path Stepper */}
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Calculated Path Nodes Sequence</span>
              
              <div className="flex flex-wrap items-center gap-2 bg-brand-light border border-slate-200 p-4 rounded-xl">
                {routeInfo.path.map((node, i) => (
                  <React.Fragment key={node}>
                    <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg p-2 text-xs shadow-sm font-bold text-slate-700">
                      <MapPin className={`h-4 w-4 shrink-0 ${i === 0 ? 'text-brand-accent' : i === routeInfo.path.length - 1 ? 'text-danger' : 'text-slate-400'}`} />
                      <span>{node}</span>
                    </div>
                    {i < routeInfo.path.length - 1 && (
                      <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* Adjacency list representation */}
          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-1.5">
              <Network className="h-4.5 w-4.5 text-brand-blue" />
              <span>Adjacency list Graph</span>
            </h3>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {Object.entries(routeInfo.adjacencyList).map(([node, edges]) => (
                <div key={node} className="text-[11px] border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0">
                  <strong className="text-brand-navy block font-bold truncate">{node}</strong>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {edges.map((e, idx) => (
                      <span key={idx} className="bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[9px] text-slate-500 font-semibold">
                        {e.node} ({e.weight}km)
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryRoutesPage;
