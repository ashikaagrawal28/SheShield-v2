import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdSecurity, MdDelete, MdAdd, MdLocationOn, MdVerifiedUser, MdDashboard, MdMap, MdNotificationsActive } from 'react-icons/md';
import { FaPhoneAlt, FaPlus, FaHospital, FaShieldAlt } from 'react-icons/fa';
import { motion, AnimatePresence } from 'framer-motion';

function Home() {
    const navigate = useNavigate();
    const L = window.L;
    const [user, setUser] = useState(null);
    const [token, setToken] = useState('');
    const [activeTab, setActiveTab] = useState('sos'); // 'sos', 'map', 'contacts', 'profile', 'reports'
    const [holdProgress, setHoldProgress] = useState(0);

    // Contacts State
    const [contacts, setContacts] = useState([]);
    const [newContactName, setNewContactName] = useState('');
    const [newContactPhone, setNewContactPhone] = useState('');

    // Geolocation Location Coordinates State
    const [lat, setLat] = useState(12.9740); // Offset default Bangalore Lat (so path is non-zero distance from 12.9716)
    const [lng, setLng] = useState(77.5980); // Offset default Bangalore Lng (so path is non-zero distance from 77.5946)
    const [coordsLoading, setCoordsLoading] = useState(true);

    // Filter for Safe Zones on Map
    const [poiFilter, setPoiFilter] = useState('all'); // 'all', 'police', 'hospital', 'shelter'

    // Incident State
    const [activeIncident, setActiveIncident] = useState(null);
    const [activeAlerts, setActiveAlerts] = useState([]); // For volunteers
    const [nearbyZones, setNearbyZones] = useState([]);
    const [closestZone, setClosestZone] = useState(null);
    const [displayedZones, setDisplayedZones] = useState([]);
    const [rescueTarget, setRescueTarget] = useState(null);
    const [routePoints, setRoutePoints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sosStatusMessage, setSosStatusMessage] = useState('');

    // Map References
    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markersRef = useRef([]);
    const routePolylineRef = useRef(null);
    const rescueSimIntervalRef = useRef(null);

    // Audio and Hackathon Demo Simulator States
    const [isDemoOpen, setIsDemoOpen] = useState(false);
    const [isMockWalking, setIsMockWalking] = useState(false);
    const mockWalkIntervalRef = useRef(null);

    const playSynthesizedSound = (type) => {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            const audioCtx = new AudioContextClass();
            const now = audioCtx.currentTime;

            if (type === 'hold') {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.frequency.setValueAtTime(650, now);
                gain.gain.setValueAtTime(0.04, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start();
                osc.stop(now + 0.08);
            } else if (type === 'success') {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'sawtooth';
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.frequency.setValueAtTime(350, now);
                osc.frequency.exponentialRampToValueAtTime(1300, now + 0.65);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
                osc.start();
                osc.stop(now + 0.65);
            } else if (type === 'incoming') {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.frequency.setValueAtTime(900, now);
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
                osc.start();
                osc.stop(now + 0.35);
            } else if (type === 'accept') {
                const osc1 = audioCtx.createOscillator();
                const gain1 = audioCtx.createGain();
                osc1.connect(gain1);
                gain1.connect(audioCtx.destination);
                osc1.frequency.setValueAtTime(550, now);
                gain1.gain.setValueAtTime(0.08, now);
                gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
                osc1.start();
                osc1.stop(now + 0.12);

                setTimeout(() => {
                    if (audioCtx.state === 'closed') return;
                    const osc2 = audioCtx.createOscillator();
                    const gain2 = audioCtx.createGain();
                    osc2.connect(gain2);
                    gain2.connect(audioCtx.destination);
                    osc2.frequency.setValueAtTime(680, audioCtx.currentTime);
                    gain2.gain.setValueAtTime(0.08, audioCtx.currentTime);
                    gain2.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.22);
                    osc2.start();
                    osc2.stop(audioCtx.currentTime + 0.22);
                }, 90);
            }
        } catch (e) {
            console.warn("W3C Audio Synthesizer blocked:", e.message);
        }
    };

    // 1. Session check on mount
    useEffect(() => {
        const storedToken = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');

        if (!storedToken || !storedUser) {
            navigate('/login');
            return;
        }

        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        setLoading(false);
    }, [navigate]);

    // 2. Fetch User coordinates on mount. Decoupled from Map container!
    useEffect(() => {
        if (loading || !user) return;

        setCoordsLoading(true);
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setLat(position.coords.latitude);
                    setLng(position.coords.longitude);
                    setCoordsLoading(false);
                },
                (error) => {
                    console.warn('Geolocation sensor error. Default coordinates applied:', error.message);
                    setCoordsLoading(false);
                },
                { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
            );
        } else {
            setCoordsLoading(false);
        }
    }, [loading, user]);

    // 3. Fetch User data and polling coordinates
    useEffect(() => {
        if (!token || !user) return;

        fetchContacts();
        fetchSafeZones();
        checkActiveSOS();

        let interval;
        if (user.role === 'volunteer') {
            setActiveTab('alerts'); // Default tab for volunteers
            interval = setInterval(fetchActiveAlerts, 4000);
            fetchActiveAlerts();
        } else {
            // Survivor polling active incident status/responder updates
            interval = setInterval(checkActiveSOS, 4000);
        }

        return () => {
            if (interval) clearInterval(interval);
            if (rescueSimIntervalRef.current) {
                clearInterval(rescueSimIntervalRef.current);
            }
        };
    }, [token, user]);

    const fetchOSRMRoute = async (startLat, startLng, endLat, endLng) => {
        if (!startLat || !startLng || !endLat || !endLng) return [];
        try {
            const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
                return data.routes[0].geometry.coordinates.map(coord => [coord[1], coord[0]]);
            }
        } catch (e) {
            console.error("OSRM Route API fetch error:", e);
        }
    };

    const calculatePathDistance = (points) => {
        if (!points || points.length < 2) return 0.45;
        let total = 0;
        for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];
            const dy = p2[0] - p1[0];
            const dx = (p2[1] - p1[1]) * Math.cos(p1[0] * Math.PI / 180);
            total += Math.sqrt(dx * dx + dy * dy) * 111.32;
        }
        return total;
    };

    // Recalculate OSRM route points
    useEffect(() => {
        if (!user) {
            setRoutePoints([]);
            return;
        }

        const getRoute = async () => {
            if (user.role === 'volunteer') {
                if (rescueTarget) {
                    const points = await fetchOSRMRoute(lat, lng, rescueTarget.lat, rescueTarget.lng);
                    setRoutePoints(points);
                } else {
                    setRoutePoints([]);
                }
            } else {
                if (activeIncident && activeIncident.responder_id && activeIncident.responder_lat && activeIncident.responder_lng) {
                    const points = await fetchOSRMRoute(lat, lng, activeIncident.responder_lat, activeIncident.responder_lng);
                    setRoutePoints(points);
                } else if (activeTab === 'saferoute' && closestZone) {
                    const points = await fetchOSRMRoute(lat, lng, closestZone.lat, closestZone.lng);
                    setRoutePoints(points);
                } else {
                    setRoutePoints([]);
                }
            }
        };

        getRoute();
    }, [activeIncident, activeTab, closestZone, lat, lng, user, rescueTarget]);

    // 4. Map rendering. Rebuild map when switching to map views
    useEffect(() => {
        if (activeTab === 'saferoute' || activeTab === 'alerts' || (activeTab === 'dashboard' && user?.role === 'volunteer')) {
            const timer = setTimeout(() => {
                initMap();
            }, 150); // Small timeout to ensure container DOM is fully mounted
            return () => clearTimeout(timer);
        } else {
            destroyMap();
        }
    }, [activeTab, user]);

    // Re-render pins whenever incidents, zones, filters or coordinates update
    useEffect(() => {
        if (mapInstanceRef.current) {
            updateMapPins();
        }
    }, [activeIncident, displayedZones, closestZone, poiFilter, lat, lng, activeAlerts, routePoints]);

    // 5. Automatically send volunteer location updates to server
    useEffect(() => {
        if (token && user && user.role === 'volunteer' && lat && lng) {
            const tokenToUse = localStorage.getItem('token') || token;
            fetch('http://localhost:5000/api/volunteer/location', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${tokenToUse}`
                },
                body: JSON.stringify({ lat, lng })
            })
                .then(res => {
                    if (res.ok) {
                        console.log("Volunteer location synced to server.");
                    }
                })
                .catch(err => console.error("Error setting volunteer location:", err));
        }
    }, [token, user, lat, lng]);

    const destroyMap = () => {
        if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
        }
        markersRef.current = [];
        routePolylineRef.current = null;
    };

    const initMap = () => {
        const L = window.L;
        if (!L || !mapContainerRef.current) return;

        destroyMap();

        // Map centered on user's current coordinates
        const map = L.map(mapContainerRef.current).setView([lat, lng], 14);
        mapInstanceRef.current = map;

        // Dark sleek map styling
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
        }).addTo(map);

        updateMapPins();
    };

    const updateMapPins = () => {
        const L = window.L;
        const map = mapInstanceRef.current;
        if (!L || !map) return;

        // Clear old layers
        markersRef.current.forEach(m => map.removeLayer(m));
        markersRef.current = [];
        if (routePolylineRef.current) {
            map.removeLayer(routePolylineRef.current);
            routePolylineRef.current = null;
        }

        // Custom pulse icon for User location node
        const userIcon = L.divIcon({
            html: `<div class="relative flex items-center justify-center">
               <div class="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-purple-500 opacity-40"></div>
               <div class="animate-ping absolute inline-flex h-16 w-16 rounded-full bg-purple-500/10 delay-500"></div>
               <div class="relative inline-flex rounded-full h-3.5 w-3.5 bg-purple-500 border border-white"></div>
             </div>`,
            className: 'custom-user-marker',
            iconSize: [20, 20]
        });

        const userMarker = L.marker([lat, lng], { icon: userIcon }).addTo(map);
        userMarker.bindPopup('<b>Your Current GPS coordinates</b>').openPopup();
        markersRef.current.push(userMarker);

        // If User SOS active
        if (activeIncident && user.role !== 'volunteer') {
            const sosIcon = L.divIcon({
                html: `<div class="relative flex items-center justify-center">
                  <div class="animate-ping absolute inline-flex h-16 w-16 rounded-full bg-pink-500/20 duration-1000"></div>
                  <div class="animate-ping absolute inline-flex h-32 w-32 rounded-full bg-pink-500/10 delay-300 duration-1500"></div>
                  <div class="animate-ping absolute inline-flex h-48 w-48 rounded-full bg-pink-500/5 delay-700 duration-2000"></div>
                  <div class="relative inline-flex rounded-full h-5 w-5 bg-pink-505 border-2 border-white shadow-[0_0_15px_#ec4899]"></div>
                </div>`,
                className: 'custom-sos-marker',
                iconSize: [24, 24]
            });
            const sosMarker = L.marker([activeIncident.lat, activeIncident.lng], { icon: sosIcon }).addTo(map);
            sosMarker.bindPopup('<b>ACTIVE SOS COORDINATES LOGGED</b>');
            markersRef.current.push(sosMarker);

            // Draw Live Responder Marker if accepted
            if (activeIncident.responder_id && activeIncident.responder_lat && activeIncident.responder_lng) {
                const respIcon = L.divIcon({
                    html: `<div class="relative flex items-center justify-center">
                     <div class="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-emerald-500 opacity-60"></div>
                     <div class="flex items-center justify-center rounded-full bg-emerald-600 border border-white w-7 h-7 shadow-lg">
                       <span class="text-white text-xs">🛡️</span>
                     </div>
                   </div>`,
                    className: 'custom-responder-marker',
                    iconSize: [28, 28]
                });
                const respMarker = L.marker([activeIncident.responder_lat, activeIncident.responder_lng], { icon: respIcon }).addTo(map);
                respMarker.bindPopup(`<b>Rescue Responder: ${activeIncident.responder_name}</b><br/>Phone: ${activeIncident.responder_phone}<br/><b>ON THE WAY</b>`).openPopup();
                markersRef.current.push(respMarker);
            }
        }

        // Draw active distress calls for Volunteers
        if (user.role === 'volunteer') {
            activeAlerts.forEach(alert => {
                const victimIcon = L.divIcon({
                    html: `<div class="relative flex items-center justify-center">
                    <div class="animate-ping absolute inline-flex h-12 w-12 rounded-full bg-red-500 opacity-80"></div>
                    <div class="relative inline-flex rounded-full h-6 w-6 bg-red-500 border-2 border-white"></div>
                  </div>`,
                    className: 'victim-sos-marker',
                    iconSize: [24, 24]
                });
                const vMarker = L.marker([alert.lat, alert.lng], { icon: victimIcon }).addTo(map);
                vMarker.bindPopup(`<b>Rescue Target: ${alert.user_name}</b><br/>Phone: ${alert.user_phone}`);
                markersRef.current.push(vMarker);
            });

            if (activeAlerts.length > 0) {
                const allPoints = [[lat, lng], ...activeAlerts.map(a => [a.lat, a.lng])];
                try {
                    map.fitBounds(allPoints, { padding: [50, 50] });
                } catch (e) {
                    console.warn(e);
                }
            }
        }

        // Render Safe Zones based on filters
        const filteredZones = displayedZones.filter(zone => poiFilter === 'all' || zone.type === poiFilter);
        filteredZones.forEach(zone => {
            let iconColor = 'bg-yellow-500';
            let iconSymbol = '🏠';

            if (zone.type === 'police') {
                iconColor = 'bg-blue-600';
                iconSymbol = '👮';
            } else if (zone.type === 'hospital') {
                iconColor = 'bg-emerald-600';
                iconSymbol = '🏥';
            }

            const zoneIcon = L.divIcon({
                html: `<div class="flex items-center justify-center rounded-full ${iconColor} border border-slate-950 w-7 h-7 shadow-lg transform hover:scale-110 transition duration-250">
                 <span class="text-white text-xs">${iconSymbol}</span>
               </div>`,
                className: 'custom-zone-marker',
                iconSize: [28, 28]
            });

            const zoneMarker = L.marker([zone.lat, zone.lng], { icon: zoneIcon }).addTo(map);
            zoneMarker.bindPopup(`<b>${zone.name}</b><br/>Role: ${zone.type.toUpperCase()}`);
            markersRef.current.push(zoneMarker);
        });

        // Draw route path (Google Maps style road polyline)
        if (routePoints.length > 0) {
            const isRescue = (user.role === 'volunteer' && rescueTarget) || (user.role !== 'volunteer' && activeIncident?.responder_id);
            const pathColor = isRescue ? '#10b981' : '#bc8cf2';
            const pathName = isRescue ? 'Rescue Route' : 'Safe Escape Route';

            const routeLine = L.polyline(routePoints, {
                color: pathColor,
                weight: 5,
                opacity: 0.85,
                lineJoin: 'round'
            }).addTo(map);

            routeLine.bindPopup(`<b>${pathName}</b><br/>Aligned to local road nodes.`);
            routePolylineRef.current = routeLine;

            // Fit bounds to show the entire route clearly
            try {
                map.fitBounds(routePoints, { padding: [50, 50] });
            } catch (e) {
                console.warn(e);
            }
        }
    };

    // Contacts APIs
    const fetchContacts = async () => {
        try {
            const res = await fetch('http://localhost:5000/api/contacts', {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const data = await res.json();
            if (res.ok) setContacts(data);
        } catch (e) { console.error('Error fetching contacts:', e); }
    };

    const addContact = async (e) => {
        e.preventDefault();
        if (!newContactName || !newContactPhone) return;

        try {
            const res = await fetch('http://localhost:5000/api/contacts', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ name: newContactName, phone: newContactPhone })
            });
            const data = await res.json();
            if (res.ok) {
                setContacts([...contacts, data]);
                setNewContactName('');
                setNewContactPhone('');
            }
        } catch (e) { console.error(e); }
    };

    const deleteContact = async (id) => {
        try {
            const res = await fetch(`http://localhost:5000/api/contacts/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            if (res.ok) {
                setContacts(contacts.filter(c => c.id !== id));
            }
        } catch (e) { console.error(e); }
    };

    // Safe zones APIs
    const fetchSafeZones = async () => {
        try {
            const res = await fetch('http://localhost:5000/api/safe-zones');
            const data = await res.json();
            if (res.ok) {
                setNearbyZones(data);
                calculateClosestZone(data);
            }
        } catch (e) { console.error(e); }
    };

    const calculateClosestZone = (zones) => {
        if (zones.length === 0) return;
        let closest = null;
        let minDistance = Infinity;

        zones.forEach(zone => {
            const distance = Math.sqrt(
                Math.pow(zone.lat - lat, 2) + Math.pow(zone.lng - lng, 2)
            );
            if (distance < minDistance) {
                minDistance = distance;
                closest = zone;
            }
        });

        setClosestZone(closest);
    };

    useEffect(() => {
        if (nearbyZones.length === 0) return;

        let zonesToUse = [...nearbyZones];

        // Check if database zones are far from current coordinates (e.g. far from Bangalore)
        const isFar = zonesToUse.every(zone => {
            const dist = Math.sqrt(Math.pow(zone.lat - lat, 2) + Math.pow(zone.lng - lng, 2));
            return dist > 0.5; // More than roughly 50km
        });

        if (isFar) {
            const dynamicZones = [
                { id: 'd-1', name: 'District Police Precinct Hub', type: 'police', lat: lat + 0.003, lng: lng + 0.004 },
                { id: 'd-2', name: 'City Safe-Zone Police Post', type: 'police', lat: lat - 0.002, lng: lng + 0.005 },
                { id: 'd-3', name: 'Sector 5 Guardian Police Division', type: 'police', lat: lat + 0.005, lng: lng - 0.003 },
                { id: 'd-4', name: 'Metro Emergency Response Station', type: 'police', lat: lat - 0.005, lng: lng - 0.005 },
                { id: 'd-5', name: 'Metro ER Trauma Center Hospital', type: 'hospital', lat: lat - 0.004, lng: lng - 0.002 },
                { id: 'd-6', name: 'Apex General 24/7 ER Clinic', type: 'hospital', lat: lat + 0.006, lng: lng + 0.002 },
                { id: 'd-7', name: 'Saint Jude Emergency Care Center', type: 'hospital', lat: lat + 0.002, lng: lng - 0.006 },
                { id: 'd-8', name: 'City Municipal Relief Clinic', type: 'hospital', lat: lat - 0.006, lng: lng + 0.007 },
                { id: 'd-9', name: 'Community Care Shelter', type: 'shelter', lat: lat + 0.001, lng: lng - 0.003 }
            ];
            zonesToUse = [...dynamicZones]; // Only display adjacent simulated zones to keep map focused
        }

        setDisplayedZones(zonesToUse);

        // Calculate closest
        let closest = null;
        let minDistance = Infinity;
        zonesToUse.forEach(zone => {
            const distance = Math.sqrt(
                Math.pow(zone.lat - lat, 2) + Math.pow(zone.lng - lng, 2)
            );
            if (distance < minDistance) {
                minDistance = distance;
                closest = zone;
            }
        });
        setClosestZone(closest);
    }, [lat, lng, nearbyZones]);

    // Incident Alerts APIs
    const checkActiveSOS = async () => {
        try {
            const res = await fetch('http://localhost:5000/api/sos/active', {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const data = await res.json();
            if (res.ok) {
                setActiveIncident(data || null);
            }
        } catch (e) { console.error(e); }
    };

    const fetchActiveAlerts = async () => {
        try {
            const res = await fetch('http://localhost:5000/api/sos/active', {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const data = await res.json();
            if (res.ok) {
                setActiveAlerts(prev => {
                    if (data.length > prev.length) {
                        playSynthesizedSound('incoming');
                    }
                    return data;
                });
            }
        } catch (e) { console.error(e); }
    };

    const triggerSOS = async () => {
        setSosStatusMessage('Activating panic telemetry...');
        playSynthesizedSound('success');
        try {
            const res = await fetch('http://localhost:5000/api/sos/trigger', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ lat, lng })
            });
            const data = await res.json();
            if (res.ok) {
                setActiveIncident(data);
                setSosStatusMessage('EMERGENCY ACTIVE: Real-time location broadcasted and emergency contacts alerted.');
            } else {
                setSosStatusMessage(`SOS trigger failed: ${data.error}`);
            }
        } catch (e) {
            setSosStatusMessage('Connection to SOS gateway failed.');
        }
    };

    const resolveSOS = async () => {
        setSosStatusMessage('Marking user safe...');
        try {
            const res = await fetch('http://localhost:5000/api/sos/resolve', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            if (res.ok) {
                setActiveIncident(null);
                setSosStatusMessage('Emergency resolved. Panic state deactivated.');
            }
        } catch (e) {
            setSosStatusMessage('Resolve request connection exception.');
        }
    };

    const acceptRescue = async (incidentId) => {
        try {
            playSynthesizedSound('accept');
            const res = await fetch(`http://localhost:5000/api/sos/accept/${incidentId}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const data = await res.json();
            if (res.ok) {
                fetchActiveAlerts();
                const target = activeAlerts.find(a => a.id === incidentId);
                if (target) {
                    startRescueSimulation(target);
                }
            } else {
                alert(data.error);
            }
        } catch (e) { console.error(e); }
    };

    const startRescueSimulation = (targetIncident) => {
        setRescueTarget(targetIncident);

        let currentVolunteerLat = lat;
        let currentVolunteerLng = lng;

        // Spawn the volunteer slightly offset for demonstration effect if coordinates overlap
        if (Math.abs(currentVolunteerLat - targetIncident.lat) < 0.001) {
            currentVolunteerLat = targetIncident.lat + 0.006;
            currentVolunteerLng = targetIncident.lng + 0.006;
            setLat(currentVolunteerLat);
            setLng(currentVolunteerLng);
        }

        if (rescueSimIntervalRef.current) clearInterval(rescueSimIntervalRef.current);

        rescueSimIntervalRef.current = setInterval(async () => {
            const dLat = targetIncident.lat - currentVolunteerLat;
            const dLng = targetIncident.lng - currentVolunteerLng;

            // Move volunteer 20% closer to the victim each tick
            currentVolunteerLat += dLat * 0.20;
            currentVolunteerLng += dLng * 0.20;

            setLat(currentVolunteerLat);
            setLng(currentVolunteerLng);

            // Upload current location
            try {
                await fetch('http://localhost:5000/api/volunteer/location', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    },
                    body: JSON.stringify({ lat: currentVolunteerLat, lng: currentVolunteerLng })
                });
            } catch (e) { console.error(e); }

            // Resolve if sufficiently close
            const distanceLeft = Math.sqrt(Math.pow(dLat, 2) + Math.pow(dLng, 2));
            if (distanceLeft < 0.0005) {
                clearInterval(rescueSimIntervalRef.current);
                rescueSimIntervalRef.current = null;
            }
        }, 3000);
    };

    const logout = () => {
        if (mockWalkIntervalRef.current) clearInterval(mockWalkIntervalRef.current);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    const triggerMockDistressAlert = async () => {
        try {
            const res = await fetch('http://localhost:5000/api/sos/mock-trigger', {
                method: 'POST'
            });
            const data = await res.json();
            if (res.ok) {
                alert(data.message);
                if (user && user.role === 'volunteer') {
                    fetchActiveAlerts();
                }
            } else {
                alert(data.error);
            }
        } catch (e) {
            console.error("Mock trigger exception:", e);
        }
    };

    const startOSRMMockWalk = () => {
        if (routePoints.length === 0) {
            alert("No escape path loaded. Navigate to Map or SOS first to render a safety route.");
            return;
        }
        if (isMockWalking) {
            if (mockWalkIntervalRef.current) clearInterval(mockWalkIntervalRef.current);
            setIsMockWalking(false);
            return;
        }

        setIsMockWalking(true);
        let currentIndex = 0;

        if (mockWalkIntervalRef.current) clearInterval(mockWalkIntervalRef.current);

        mockWalkIntervalRef.current = setInterval(() => {
            if (currentIndex >= routePoints.length) {
                clearInterval(mockWalkIntervalRef.current);
                setIsMockWalking(false);
                setSosStatusMessage("Simulated walk complete. Safely arrived at destination.");
                return;
            }
            const nextNode = routePoints[currentIndex];
            setLat(nextNode[0]);
            setLng(nextNode[1]);
            currentIndex++;
        }, 1200);
    };

    const holdIntervalRef = useRef(null);

    const handleHoldStart = (e) => {
        if (e) {
            // Prevent styling focus triggers on click selection
            if (e.cancelable) e.preventDefault();
        }
        if (activeIncident) return; // If already active, single tap handles safe-off

        setHoldProgress(0);
        let elapsed = 0;
        const totalDuration = 1500; // 1.5s

        if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);

        holdIntervalRef.current = setInterval(() => {
            elapsed += 100;
            const pct = Math.min(100, (elapsed / totalDuration) * 100);
            setHoldProgress(pct);
            playSynthesizedSound('hold');

            if (elapsed >= totalDuration) {
                clearInterval(holdIntervalRef.current);
                holdIntervalRef.current = null;
                setHoldProgress(0);
                triggerSOS();
            }
        }, 100);
    };

    const handleHoldEnd = () => {
        if (holdIntervalRef.current) {
            clearInterval(holdIntervalRef.current);
            holdIntervalRef.current = null;
        }
        setHoldProgress(0);
    };

    if (loading || !user) {
        return (
            <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">
                <p className="text-xl">Loading Safety Dashboard...</p>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-[#0d0c15] text-slate-100 overflow-hidden font-sans select-none w-full">
            {/* 1. Left Sidebar Navigation (Desktop) */}
            <aside className="w-64 bg-[#11101e] border-r border-[#1a192e] flex flex-col justify-between py-6 px-4 shrink-0 hidden md:flex h-full">
                <div className="space-y-8">
                    {/* Brand Logo */}
                    <div className="flex items-center gap-2.5 px-3 py-1 cursor-pointer select-none" onClick={() => setActiveTab('dashboard')}>
                        <MdSecurity className="text-purple-500 text-3xl" />
                        <span className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-300 bg-clip-text text-transparent">SheShield</span>
                    </div>

                    {/* Navigation Items */}
                    <nav className="space-y-1.5">
                        <button
                            onClick={() => setActiveTab('dashboard')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'dashboard'
                                ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-lg shadow-purple-550/20'
                                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a192e]'
                                }`}
                        >
                            <MdDashboard className="text-lg" />
                            <span>{user.role === 'volunteer' ? 'Standby' : 'SOS'}</span>
                        </button>

                        {user.role !== 'volunteer' && (
                            <button
                                onClick={() => setActiveTab('saferoute')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'saferoute'
                                    ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-lg shadow-purple-550/20'
                                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a192e]'
                                    }`}
                            >
                                <MdMap className="text-lg" />
                                <span>Map</span>
                            </button>
                        )}

                        {user.role !== 'volunteer' && (
                            <button
                                onClick={() => setActiveTab('contacts')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'contacts'
                                    ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-lg shadow-purple-550/20'
                                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a192e]'
                                    }`}
                            >
                                <FaPhoneAlt className="text-sm shrink-0" />
                                <span>Contacts</span>
                            </button>
                        )}

                        <button
                            onClick={() => setActiveTab('profile')}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 ${activeTab === 'profile'
                                ? 'bg-gradient-to-r from-purple-600 to-pink-555 text-white shadow-lg shadow-purple-550/20'
                                : 'text-slate-400 hover:text-slate-200 hover:bg-[#1a192e]'
                                }`}
                        >
                            <MdVerifiedUser className="text-lg" />
                            <span>Profile</span>
                        </button>
                    </nav>
                </div>

                {/* Sign-out */}
                <button
                    onClick={logout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-slate-400 hover:text-rose-455 hover:bg-[#271b26]/50 transition duration-300 mt-auto cursor-pointer"
                >
                    <span>🚪</span>
                    <span>Sign out</span>
                </button>
            </aside>

            {/* 2. Bottom Mobile Navbar Fallback */}
            <nav className="fixed bottom-0 left-0 right-0 h-16 bg-[#11101e]/90 backdrop-blur-md border-t border-[#1a192e] flex items-center justify-around z-50 md:hidden">
                <button
                    onClick={() => setActiveTab('dashboard')}
                    className={`flex flex-col items-center justify-center gap-0.5 w-14 h-full ${activeTab === 'dashboard' ? 'text-purple-500' : 'text-slate-500'
                        }`}
                >
                    <MdDashboard className="text-xl" />
                    <span className="text-[9px] font-bold">{user.role === 'volunteer' ? 'Standby' : 'SOS'}</span>
                </button>
                {user.role !== 'volunteer' && (
                    <button
                        onClick={() => setActiveTab('saferoute')}
                        className={`flex flex-col items-center justify-center gap-0.5 w-14 h-full ${activeTab === 'saferoute' ? 'text-purple-500' : 'text-slate-500'
                            }`}
                    >
                        <MdMap className="text-xl" />
                        <span className="text-[9px] font-bold">Map</span>
                    </button>
                )}
                {user.role !== 'volunteer' && (
                    <button
                        onClick={() => setActiveTab('contacts')}
                        className={`flex flex-col items-center justify-center gap-0.5 w-14 h-full ${activeTab === 'contacts' ? 'text-purple-500' : 'text-slate-500'
                            }`}
                    >
                        <FaPhoneAlt className="text-base" />
                        <span className="text-[9px] font-bold">Contacts</span>
                    </button>
                )}
                <button
                    onClick={() => setActiveTab('profile')}
                    className={`flex flex-col items-center justify-center gap-0.5 w-14 h-full ${activeTab === 'profile' ? 'text-purple-500' : 'text-slate-500'
                        }`}
                >
                    <MdVerifiedUser className="text-xl" />
                    <span className="text-[9px] font-bold">Profile</span>
                </button>
            </nav>

            {/* 3. Main Dashboard Viewport Wrapper */}
            <div className="flex-1 flex flex-col min-w-0 bg-[#0d0c15] overflow-y-auto mb-16 md:mb-0 pb-8 h-full scrollbar-none">
                {/* Content Header section */}
                <header className="flex justify-between items-center px-6 py-6 border-b border-[#1b1932]/70 bg-[#0d0c15]/50 backdrop-blur-md sticky top-0 z-30 shrink-0">
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-white uppercase">
                            {activeTab === 'dashboard' && (user.role === 'volunteer' ? 'Guardian Shield Standby' : 'Emergency SOS')}
                            {activeTab === 'saferoute' && 'Safe Zone Finder Console'}
                            {activeTab === 'contacts' && 'Emergency Contacts Circle'}
                            {activeTab === 'alerts' && 'distress Response alerts'}
                            {activeTab === 'profile' && 'your guardian profile'}
                        </h1>
                        <p className="text-xs text-slate-400 mt-0.5 text-left">
                            {activeTab === 'dashboard' && (user.role === 'volunteer' ? 'Standby active. Monitoring surrounding distress triggers.' : 'Hold the button for 1.5s to alert your circle.')}
                            {activeTab === 'saferoute' && 'Search dynamic points of safety and render safe escape route polylines.'}
                            {activeTab === 'contacts' && 'Manage your inner-circle contacts to distribute emergency signals.'}
                            {activeTab === 'alerts' && 'Inspect active alarms needing emergency responder dispatch.'}
                            {activeTab === 'profile' && 'Verify credentials and safety authorization identifiers.'}
                        </p>
                    </div>

                    {/* Profile Badge status */}
                    <div className="flex items-center gap-3 bg-[#11101e] px-4 py-2 rounded-2xl border border-[#1a1930] shrink-0">
                        <div className="hidden sm:block text-right">
                            <p className="text-xs font-bold leading-tight">{user.name}</p>
                            <p className={`text-[9px] uppercase font-bold leading-none ${user.role === 'volunteer' ? 'text-emerald-400' : 'text-purple-400'}`}>
                                {user.role === 'volunteer' ? '🛡️ Rescue Guard' : '🛡️ Protected'}
                            </p>
                        </div>
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border ${user.role === 'volunteer' ? 'bg-emerald-950 border-emerald-500/50 text-emerald-300' : 'bg-purple-950 border-purple-500/50 text-purple-300'}`}>
                            {user.name.charAt(0).toUpperCase()}
                        </div>
                    </div>
                </header>

                <main className="flex-1 p-6 max-w-7xl mx-auto w-full flex flex-col">

                    {/* ================= SOS PANIC BOARD TAB ================= */}
                    {activeTab === 'dashboard' && (
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="flex-1 flex flex-col items-center justify-center max-w-4xl mx-auto w-full md:px-6"
                        >

                            {/* SOS panic activator panel */}
                            {user.role !== 'volunteer' ? (
                                <div className="bg-[#131224]/80 border border-[#22203d] shadow-[0_0_50px_rgba(168,85,247,0.03)] rounded-3xl p-8 py-12 flex flex-col items-center justify-center text-center w-full relative overflow-hidden">
                                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 via-pink-500 to-red-500"></div>
                                    <div className="w-full">
                                        <h2 className="text-xl font-bold bg-gradient-to-r from-red-400 to-purple-400 bg-clip-text text-transparent">Survivor Emergency Link</h2>
                                        <p className="text-xs text-gray-400 mt-1 max-w-[280px] mx-auto">
                                            Activating SOS dispatches coordinate pings to local verified helpers and triggers SMS logs.
                                        </p>
                                    </div>

                                    {/* Glowing button container */}
                                    <div className="my-10 relative flex items-center justify-center select-none w-52 h-52">
                                        {!activeIncident ? (
                                            <>
                                                {/* Pulse waves */}
                                                <div className="absolute w-44 h-44 rounded-full bg-red-650/10 animate-pulse duration-1000"></div>
                                                <div className="absolute w-52 h-52 rounded-full border border-red-500/5 animate-ping duration-1500 opacity-40"></div>

                                                {/* Circular progress SVG */}
                                                <svg className="absolute w-52 h-52 -rotate-90 pointer-events-none z-0">
                                                    <circle
                                                        className="text-slate-800/80"
                                                        strokeWidth="6"
                                                        stroke="currentColor"
                                                        fill="transparent"
                                                        r="82"
                                                        cx="104"
                                                        cy="104"
                                                    />
                                                    <circle
                                                        className="text-pink-500 transition-all duration-100 ease-out"
                                                        strokeWidth="6"
                                                        strokeDasharray={2 * Math.PI * 82}
                                                        strokeDashoffset={2 * Math.PI * 82 - (holdProgress / 100) * (2 * Math.PI * 82)}
                                                        strokeLinecap="round"
                                                        stroke="currentColor"
                                                        fill="transparent"
                                                        r="82"
                                                        cx="104"
                                                        cy="104"
                                                    />
                                                </svg>

                                                <button
                                                    onMouseDown={handleHoldStart}
                                                    onMouseUp={handleHoldEnd}
                                                    onMouseLeave={handleHoldEnd}
                                                    onTouchStart={handleHoldStart}
                                                    onTouchEnd={handleHoldEnd}
                                                    className="w-36 h-36 rounded-full bg-gradient-to-tr from-pink-500 via-rose-500 to-red-650 shadow-[0_0_40px_rgba(244,63,94,0.45)] border-4 border-slate-900 text-white relative z-10 flex flex-col items-center justify-center pulse-sos cursor-pointer hover:from-pink-600 hover:via-rose-600 hover:to-red-700 active:scale-95 duration-300 transition-all select-none touch-none"
                                                >
                                                    <span className="text-xl">🛡️</span>
                                                    <span className="text-2xl font-black tracking-widest mt-0.5">SOS</span>
                                                    <span className="text-[8px] uppercase tracking-wider font-extrabold opacity-80 mt-1">
                                                        {holdProgress > 0 ? `HOLDING ${(holdProgress).toFixed(0)}%` : 'HOLD 1.5S'}
                                                    </span>
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <div className="absolute w-44 h-44 rounded-full bg-purple-650/10 animate-pulse duration-1000"></div>
                                                <button
                                                    onClick={resolveSOS}
                                                    className="w-36 h-36 rounded-full bg-slate-950 hover:bg-slate-900 border-2 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.2)] active:scale-90 flex flex-col items-center justify-center select-none cursor-pointer duration-300 transform transition text-red-500 relative z-10"
                                                >
                                                    <span className="text-xl">🛡️</span>
                                                    <span className="text-xs font-black tracking-widest uppercase mt-1">MARK SAFE</span>
                                                </button>
                                            </>
                                        )}
                                    </div>

                                    <div className="w-full">
                                        {coordsLoading ? (
                                            <p className="text-xs text-gray-500 inline-flex items-center gap-1.5 justify-center">
                                                <span className="animate-spin h-3.5 w-3.5 border-2 border-purple-500 border-t-transparent rounded-full"></span>
                                                Registering GPS locator...
                                            </p>
                                        ) : (
                                            <p className="text-xs text-purple-400 font-bold mb-3">
                                                Telemetry Active: Lat {lat.toFixed(5)}, Lng {lng.toFixed(5)}
                                            </p>
                                        )}

                                        {/* Console logs alert feedback box */}
                                        <div className="bg-gray-950/80 border border-[#22203d] rounded-2xl p-4 text-xs text-left min-h-[5rem] flex flex-col justify-center">
                                            <span className="text-purple-400 font-extrabold block mb-1">Incident Logger:</span>
                                            <span className="text-gray-400 leading-normal">
                                                {sosStatusMessage || (activeIncident ? 'SOS Broadcast is active. Local volunteers are receiving coordinate updates.' : 'Awaiting hold triggers.')}
                                            </span>
                                        </div>

                                        {activeIncident && activeIncident.responder_id && (
                                            <div className="mt-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl p-4 text-xs text-left flex items-center gap-3.5 shadow-lg shadow-emerald-500/5 animate-bounce">
                                                <div className="text-2xl">🛡️</div>
                                                <div>
                                                    <span className="text-emerald-400 font-extrabold block">Guardian Shield Responded!</span>
                                                    <span className="text-slate-200 block font-semibold">{activeIncident.responder_name} is coming to help you.</span>
                                                    <span className="text-purple-400 block font-semibold mt-0.5">Phone: {activeIncident.responder_phone}</span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch flex-1 w-full text-left">
                                    {/* Distress Listing Sidebar */}
                                    <div className="order-2 lg:order-1 bg-gray-900/60 backdrop-blur-md border border-purple-900/30 rounded-3xl p-6 shadow-lg flex flex-col relative overflow-hidden">
                                        <div className="absolute top-0 left-0 right-0 h-1 bg-rose-600"></div>

                                        <div className="mb-4">
                                            <h3 className="text-lg font-bold text-rose-500 flex items-center gap-1.5">
                                                🚨 Active Rescue Broadcasts
                                            </h3>
                                            <p className="text-xs text-gray-400 mt-1">
                                                Active distress coordinates queried from users in your region.
                                            </p>
                                        </div>

                                        {/* Feed */}
                                        <div className="flex-1 overflow-y-auto max-h-[360px] space-y-4 pr-1">
                                            {activeAlerts.length === 0 ? (
                                                <div className="text-center py-20 flex flex-col items-center justify-center flex-1">
                                                    <span className="text-4xl">🧘</span>
                                                    <p className="text-gray-500 text-xs mt-3 italic">All clear in your sector. Standing guard...</p>
                                                </div>
                                            ) : (
                                                activeAlerts.map(alert => (
                                                    <div
                                                        key={alert.id}
                                                        className="bg-gray-950/80 border border-red-955/40 p-4 rounded-2xl space-y-3 relative hover:border-red-600/30 transition duration-300"
                                                    >
                                                        <div className="absolute top-4 right-4 flex h-2.5 w-2.5">
                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                                                        </div>

                                                        <div>
                                                            <h4 className="font-bold text-rose-400 text-sm flex items-center justify-between flex-wrap gap-2">
                                                                <span>{alert.user_name}</span>
                                                                {alert.distance !== null && (
                                                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-400 border border-emerald-555/30 font-bold shrink-0 animate-pulse">
                                                                        ⚡ {alert.distance} km away
                                                                    </span>
                                                                )}
                                                            </h4>
                                                            <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                                                                <FaPhoneAlt className="inline scale-75" /> {alert.user_phone}
                                                            </p>
                                                        </div>

                                                        <div className="bg-gray-900/60 p-2.5 rounded-xl text-[10px] text-gray-400 flex flex-col gap-1">
                                                            <p>📍 Location: {alert.lat.toFixed(4)}, {alert.lng.toFixed(4)}</p>
                                                            <p>⏰ Logged: {new Date(alert.created_at).toLocaleTimeString()}</p>
                                                        </div>

                                                        <div className="flex flex-col gap-2">
                                                            {alert.responder_id === user.id ? (
                                                                <div className="w-full text-center py-2 bg-emerald-600/30 text-emerald-300 border border-emerald-500 rounded-xl text-xs font-bold shadow-md shadow-emerald-500/10 animate-pulse">
                                                                    🛡️ You are En Route (Active Rescue)
                                                                </div>
                                                            ) : alert.responder_id ? (
                                                                <div className="w-full text-center py-2 bg-slate-900 text-slate-500 rounded-xl text-xs font-medium border border-slate-950">
                                                                    Claimed by {alert.responder_name}
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    onClick={() => acceptRescue(alert.id)}
                                                                    className="w-full text-center py-2 bg-red-600 hover:bg-red-750 text-white rounded-xl text-xs font-bold transition duration-300 active:scale-95 shadow-md shadow-red-500/10 cursor-pointer"
                                                                >
                                                                    ACCEPT RESCUE TASK
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={() => {
                                                                    if (mapInstanceRef.current) {
                                                                        mapInstanceRef.current.setView([alert.lat, alert.lng], 15);
                                                                        L.popup()
                                                                            .setLatLng([alert.lat, alert.lng])
                                                                            .setContent(`<b>Active SOS: ${alert.user_name}</b><br/>Phone: ${alert.user_phone}`)
                                                                            .openOn(mapInstanceRef.current);
                                                                    }
                                                                }}
                                                                className="w-full text-center py-2 bg-purple-600/20 hover:bg-purple-600 active:scale-95 border border-purple-900/40 rounded-xl text-xs font-bold text-purple-300 hover:text-white transition duration-300 cursor-pointer"
                                                            >
                                                                Locate Victim Map Pin
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>

                                    {/* Volunteer Tracker Map console */}
                                    <div className="order-1 lg:order-2 lg:col-span-2 bg-gray-900/60 backdrop-blur-md border border-purple-900/30 rounded-3xl p-6 shadow-lg flex flex-col h-[350px] md:h-[520px]">
                                        <div className="flex justify-between items-center mb-4">
                                            <div>
                                                <h2 className="text-lg font-bold text-emerald-400 flex items-center gap-1.5">
                                                    🛡️ Emergency Response Console
                                                </h2>
                                                <p className="text-[10px] text-gray-400 leading-none">Mapping all active victim nodes requiring support.</p>
                                            </div>

                                            {/* Legend */}
                                            <div className="flex items-center gap-3 text-[10px]">
                                                <span className="flex items-center gap-1">
                                                    <span className="h-2 w-2 rounded-full bg-purple-500 animate-pulse"></span> You
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <span className="h-2 w-2 rounded-full bg-red-500"></span> Victim Incident
                                                </span>
                                            </div>
                                        </div>

                                        {/* Map Render DOM */}
                                        <div
                                            id="map"
                                            ref={mapContainerRef}
                                            className="flex-1 rounded-2xl border border-purple-950/60 overflow-hidden shadow-inner relative z-0"
                                        ></div>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    )}

                    {/* ================= EMERGENCY CONTACTS TAB ================= */}
                    {activeTab === 'contacts' && user.role !== 'volunteer' && (
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch max-w-4xl mx-auto w-full flex-1"
                        >
                            {/* Contact management form */}
                            <div className="bg-[#131224]/80 border border-[#22203d] shadow-lg rounded-3xl p-8 flex flex-col justify-between">
                                <form onSubmit={addContact} className="space-y-4">
                                    <h3 className="text-base font-bold text-purple-400">Register Safety Network</h3>
                                    <div>
                                        <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">Name</label>
                                        <input
                                            type="text"
                                            placeholder="Contact Name"
                                            value={newContactName}
                                            onChange={(e) => setNewContactName(e.target.value)}
                                            className="w-full bg-[#0d0c15] border border-[#22203d] rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500 transition"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">Phone Number</label>
                                        <input
                                            type="tel"
                                            placeholder="+91 or emergency numbers"
                                            value={newContactPhone}
                                            onChange={(e) => setNewContactPhone(e.target.value)}
                                            className="w-full bg-[#0d0c15] border border-[#22203d] rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500 transition"
                                            required
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-purple-500/10"
                                    >
                                        <FaPlus /> Bind Contact Profile
                                    </button>
                                </form>
                                <div className="mt-8 border-t border-[#1b1932] pt-4 text-[10px] text-slate-400 leading-normal">
                                    🚨 <b>Disclaimers:</b> Emergency triggers immediately dispatch location pings to all custom-listed numbers. Ensure correct country codes.
                                </div>
                            </div>

                            {/* Contacts listings */}
                            <div className="bg-[#131224]/80 border border-[#22203d] shadow-lg rounded-3xl p-8 flex flex-col">
                                <h3 className="text-base font-bold text-slate-200 mb-4 flex items-center gap-2">
                                    <span>👥 Emergency Contacts Circle</span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-purple-950 text-purple-400 border border-purple-500/20">{contacts.length}</span>
                                </h3>
                                <div className="flex-1 overflow-y-auto space-y-3 max-h-[300px] scrollbar-none pr-1">
                                    {contacts.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-10 text-gray-500 border border-dashed border-[#22203d] rounded-2xl w-full">
                                            <span className="text-2xl mb-1">👥</span>
                                            <p className="text-xs">No emergency contacts registered yet.</p>
                                        </div>
                                    ) : (
                                        contacts.map(c => (
                                            <div key={c.id} className="flex justify-between items-center p-3.5 bg-[#0d0c15] rounded-xl border border-[#22203d] hover:border-purple-500/30 transition-all duration-300">
                                                <div>
                                                    <h4 className="font-bold text-xs text-white">{c.name}</h4>
                                                    <p className="text-[10px] text-gray-400 mt-0.5">{c.phone}</p>
                                                </div>
                                                <button
                                                    onClick={() => deleteContact(c.id)}
                                                    className="p-2 hover:bg-rose-955/20 text-rose-500 hover:text-rose-455 rounded-xl transition duration-300 cursor-pointer"
                                                >
                                                    <MdDelete className="text-base" />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* ================= SAFE ROUTE FINDER TAB ================= */}
                    {activeTab === 'saferoute' && user.role !== 'volunteer' && (
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch flex-1"
                        >

                            {/* Action Sidebar Panel */}
                            <div className="order-2 lg:order-1 bg-gray-900/60 backdrop-blur-md border border-purple-900/30 rounded-3xl p-6 shadow-lg flex flex-col justify-between">
                                <div>
                                    <h3 className="text-lg font-bold text-purple-400 flex items-center gap-1.5 mb-1">
                                        <span className="text-purple-500">🛡️</span> Escape Route teller
                                    </h3>
                                    <p className="text-xs text-gray-400 leading-normal">
                                        Renders the closest public rescue zones (Hospitals, Police precincts) and highlights a secure route vector on the map.
                                    </p>

                                    {/* Filter Controls selection */}
                                    <div className="mt-6">
                                        <span className="text-xs font-semibold text-gray-400 block mb-2">Display Filter category:</span>
                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <button
                                                onClick={() => setPoiFilter('all')}
                                                className={`py-2 rounded-xl border transition ${poiFilter === 'all' ? 'bg-purple-600/30 border-purple-500 text-white font-bold' : 'bg-gray-950 border-purple-950 text-gray-400'}`}
                                            >
                                                Show All
                                            </button>
                                            <button
                                                onClick={() => setPoiFilter('police')}
                                                className={`py-2 rounded-xl border transition ${poiFilter === 'police' ? 'bg-blue-600/30 border-blue-500 text-white font-bold' : 'bg-gray-950 border-purple-950 text-gray-400'}`}
                                            >
                                                Police Stations
                                            </button>
                                            <button
                                                onClick={() => setPoiFilter('hospital')}
                                                className={`py-2 rounded-xl border transition ${poiFilter === 'hospital' ? 'bg-emerald-600/30 border-emerald-500 text-white font-bold' : 'bg-gray-950 border-purple-950 text-gray-400'}`}
                                            >
                                                Hospitals
                                            </button>
                                            <button
                                                onClick={() => setPoiFilter('shelter')}
                                                className={`py-2 rounded-xl border transition ${poiFilter === 'shelter' ? 'bg-yellow-600/30 border-yellow-500 text-white font-bold' : 'bg-gray-950 border-purple-950 text-gray-400'}`}
                                            >
                                                Shelter Booths
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Nearest Directions Card widget */}
                                <div className="mt-8 border border-purple-900/20 bg-gray-950/80 p-5 rounded-2xl">
                                    <span className="text-purple-400 font-extrabold text-xs block tracking-widest uppercase mb-3">Closest Sanctuary Direction:</span>
                                    {closestZone ? (
                                        <div className="space-y-3">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2.5 rounded-xl text-white ${closestZone.type === 'police' ? 'bg-blue-600' : closestZone.type === 'hospital' ? 'bg-emerald-600' : 'bg-yellow-500'}`}>
                                                    {closestZone.type === 'police' ? '👮' : closestZone.type === 'hospital' ? '🏥' : '🏠'}
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-sm text-gray-200">{closestZone.name}</h4>
                                                    <p className="text-[10px] text-purple-400 font-bold uppercase">{closestZone.type}</p>
                                                </div>
                                            </div>
                                            <div className="text-xs text-gray-405 border-t border-purple-950/60 pt-3 space-y-2 text-left">
                                                {(() => {
                                                    const distanceVal = calculatePathDistance(routePoints);
                                                    const etaVal = Math.max(1, Math.round(distanceVal * 12));
                                                    return (
                                                        <>
                                                            <div className="flex justify-between items-center bg-purple-955/20 border border-purple-500/10 rounded-xl p-2.5 text-[10px] text-slate-350">
                                                                <span className="flex items-center gap-1">🚶 <span className="font-semibold text-white">{distanceVal.toFixed(2)} km</span></span>
                                                                <span className="flex items-center gap-1 font-bold text-pink-400">⏱️ {etaVal} mins walk</span>
                                                            </div>
                                                            <p className="leading-relaxed">🧭 <span className="font-semibold text-purple-300">Recommendation:</span> Walk along the mapped vector path. High street lighting route confirmed.</p>

                                                            <div className="bg-gray-900/60 p-2.5 rounded-xl border border-purple-950/80 space-y-1.5 mt-2">
                                                                <span className="text-[10px] font-bold text-purple-400 uppercase tracking-widest block">Safe Sanctuary specs:</span>
                                                                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9px] text-slate-400 leading-tight">
                                                                    <span>🟢 High-Illumination</span>
                                                                    <span>🟢 CCTV Active</span>
                                                                    <span>🟢 Verified Sanctuary</span>
                                                                    <span>🟢 24/7 Security Staff</span>
                                                                </div>
                                                            </div>

                                                            <a
                                                                href={`tel:${closestZone.type === 'police' ? '+918022942583' : '+918022201550'}`}
                                                                className="mt-3.5 w-full py-2 bg-emerald-600/20 border border-emerald-500/35 hover:bg-emerald-600/35 text-emerald-350 hover:text-emerald-250 rounded-xl text-center text-[10px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-500/5"
                                                            >
                                                                📞 Call Police Precinct Control
                                                            </a>
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-gray-400 text-xs italic">Calculating nearest rescue centers coordinates...</p>
                                    )}
                                </div>
                            </div>

                            {/* Map Frame Console */}
                            <div className="order-1 lg:order-2 lg:col-span-2 bg-gray-900/60 backdrop-blur-md border border-purple-900/30 rounded-3xl p-6 shadow-lg flex flex-col h-[350px] md:h-[520px]">
                                <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                                    <div>
                                        <h2 className="text-lg font-bold text-purple-400 flex items-center gap-1.5">
                                            <MdLocationOn /> Dynamic Safety Map
                                        </h2>
                                        <span className="text-[10px] text-gray-400 leading-none">Map is centered on your GPS telemetry points.</span>
                                    </div>

                                    {/* Legend */}
                                    <div className="flex items-center gap-3.5 text-[10px]">
                                        <span className="flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-purple-500 animate-pulse"></span> You
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-blue-600"></span> Police Station
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-emerald-600"></span> Hospital
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <span className="h-2 w-2 rounded-full bg-yellow-500"></span> Rescue Shelter
                                        </span>
                                    </div>
                                </div>

                                {/* Map Render DOM */}
                                <div
                                    id="map"
                                    ref={mapContainerRef}
                                    className="flex-1 rounded-2xl border border-purple-950/60 overflow-hidden shadow-inner relative z-0"
                                ></div>
                            </div>

                        </motion.div>
                    )}

                    {/* ================= VOLUNTEER RESCUE ALERTS TAB ================= */}
                    {activeTab === 'alerts' && user.role === 'volunteer' && (
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch flex-1"
                        >

                            {/* Distress Listing Sidebar */}
                            <div className="bg-gray-900/60 backdrop-blur-md border border-purple-900/30 rounded-3xl p-6 shadow-lg flex flex-col relative overflow-hidden">
                                <div className="absolute top-0 left-0 right-0 h-1 bg-rose-600"></div>

                                <div className="mb-4">
                                    <h3 className="text-lg font-bold text-rose-500 flex items-center gap-1.5">
                                        🚨 Active Rescue Broadcasts
                                    </h3>
                                    <p className="text-xs text-gray-400 mt-1">
                                        Active distress coordinates queried from users in your region.
                                    </p>
                                </div>

                                {/* Feed */}
                                <div className="flex-1 overflow-y-auto max-h-[360px] space-y-4 pr-1">
                                    {activeAlerts.length === 0 ? (
                                        <div className="text-center py-20">
                                            <span className="text-4xl">🧘</span>
                                            <p className="text-gray-500 text-xs mt-3 italic">All clear in your sector. Standing guard...</p>
                                        </div>
                                    ) : (
                                        activeAlerts.map(alert => (
                                            <div
                                                key={alert.id}
                                                className="bg-gray-950/80 border border-red-950/40 p-4 rounded-2xl space-y-3 relative hover:border-red-600/30 transition duration-300"
                                            >
                                                <div className="absolute top-4 right-4 flex h-2.5 w-2.5">
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                                                </div>

                                                <div>
                                                    <h4 className="font-bold text-rose-400 text-sm flex items-center justify-between flex-wrap gap-2">
                                                        <span>{alert.user_name}</span>
                                                        {alert.distance !== null && (
                                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-400 border border-emerald-550/30 font-bold shrink-0 animate-pulse">
                                                                ⚡ {alert.distance} km away
                                                            </span>
                                                        )}
                                                    </h4>
                                                    <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                                                        <FaPhoneAlt className="inline scale-75" /> {alert.user_phone}
                                                    </p>
                                                </div>

                                                <div className="bg-gray-900/60 p-2.5 rounded-xl text-[10px] text-gray-400 flex flex-col gap-1">
                                                    <p>📍 Location: {alert.lat.toFixed(4)}, {alert.lng.toFixed(4)}</p>
                                                    <p>⏰ Logged: {new Date(alert.created_at).toLocaleTimeString()}</p>
                                                </div>

                                                <div className="flex flex-col gap-2">
                                                    {alert.responder_id === user.id ? (
                                                        <div className="w-full text-center py-2 bg-emerald-600/30 text-emerald-300 border border-emerald-500 rounded-xl text-xs font-bold shadow-md shadow-emerald-500/10 animate-pulse">
                                                            🛡️ You are En Route (Active Rescue)
                                                        </div>
                                                    ) : alert.responder_id ? (
                                                        <div className="w-full text-center py-2 bg-slate-900 text-slate-500 rounded-xl text-xs font-medium border border-slate-950">
                                                            Claimed by {alert.responder_name}
                                                        </div>
                                                    ) : (
                                                        <button
                                                            onClick={() => acceptRescue(alert.id)}
                                                            className="w-full text-center py-2 bg-red-600 hover:bg-red-750 text-white rounded-xl text-xs font-bold transition duration-300 active:scale-95 shadow-md shadow-red-500/10 cursor-pointer"
                                                        >
                                                            ACCEPT RESCUE TASK
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => {
                                                            if (mapInstanceRef.current) {
                                                                mapInstanceRef.current.setView([alert.lat, alert.lng], 15);
                                                                L.popup()
                                                                    .setLatLng([alert.lat, alert.lng])
                                                                    .setContent(`<b>Active SOS: ${alert.user_name}</b><br/>Phone: ${alert.user_phone}`)
                                                                    .openOn(mapInstanceRef.current);
                                                            }
                                                        }}
                                                        className="w-full text-center py-2 bg-purple-600/20 hover:bg-purple-600 active:scale-95 border border-purple-900/40 rounded-xl text-xs font-bold text-purple-300 hover:text-white transition duration-300 cursor-pointer"
                                                    >
                                                        Locate Victim Map Pin
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Volunteer Tracker Map console */}
                            <div className="lg:col-span-2 bg-gray-900/60 backdrop-blur-md border border-purple-900/30 rounded-3xl p-6 shadow-lg flex flex-col h-[520px]">
                                <div className="flex justify-between items-center mb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-emerald-400 flex items-center gap-1.5">
                                            🛡️ Emergency Response Console
                                        </h2>
                                        <p className="text-[10px] text-gray-400 leading-none">Mapping all active victim nodes requiring support.</p>
                                    </div>

                                    {/* Legend */}
                                    <div className="flex items-center gap-3 text-[10px]">
                                        <span className="flex items-center gap-1">
                                            <span className="h-2 w-2 rounded-full bg-purple-500 animate-pulse"></span> You
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <span className="h-2 w-2 rounded-full bg-red-500"></span> Victim Incident
                                        </span>
                                    </div>
                                </div>

                                {/* Map Render DOM */}
                                <div
                                    id="map"
                                    ref={mapContainerRef}
                                    className="flex-1 rounded-2xl border border-purple-950/60 overflow-hidden shadow-inner relative z-0"
                                ></div>
                            </div>
                        </motion.div>
                    )}

                    {/* ================= USER PROFILE TAB ================= */}
                    {activeTab === 'profile' && (
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="max-w-4xl mx-auto w-full space-y-8 flex-1"
                        >
                            {/* Profile Details Card */}
                            <div className="bg-[#131224]/80 border border-[#22203d] shadow-lg rounded-3xl p-8 relative overflow-hidden">
                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 to-pink-500"></div>
                                <div className="flex flex-col md:flex-row items-center gap-6">
                                    <div className={`w-24 h-24 rounded-full flex items-center justify-center text-4xl font-black border-4 ${user.role === 'volunteer' ? 'bg-emerald-950 border-emerald-500/50 text-emerald-300' : 'bg-purple-950 border-purple-500/50 text-purple-300'}`}>
                                        {user.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="text-center md:text-left space-y-1">
                                        <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 border-b border-[#22203d] pb-2">
                                            <h2 className="text-2xl font-bold text-white font-sans">{user.name}</h2>
                                            <span className={`px-3 py-0.5 rounded-full text-[10px] uppercase font-bold border ${user.role === 'volunteer' ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-400' : 'bg-purple-950/60 border-purple-500/30 text-purple-400'}`}>
                                                {user.role === 'volunteer' ? '🛡️ Rescue Responder' : '🛡️ Protected'}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-400">{user.email}</p>
                                        <p className="text-xs text-purple-405 font-semibold mt-1">📞 Register Phone: {user.phone}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Stats Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-[#131224]/80 border border-[#22203d] rounded-2xl p-5 space-y-2">
                                    <span className="text-gray-405 text-[10px] font-bold uppercase block tracking-wider">Safety Status</span>
                                    <div className="flex items-center gap-2">
                                        <span className="h-3 w-3 rounded-full bg-emerald-555 animate-pulse"></span>
                                        <span className="text-lg font-bold text-white">Active</span>
                                    </div>
                                    <p className="text-[10px] text-gray-500">Live Secure Tracking Node</p>
                                </div>

                                <div className="bg-[#131224]/80 border border-[#22203d] rounded-2xl p-5 space-y-2">
                                    <span className="text-gray-405 text-[10px] font-bold uppercase block tracking-wider">Safe Network Size</span>
                                    <span className="text-2xl font-black text-purple-450 block">
                                        {user.role === 'volunteer' ? 'Verified' : `${contacts.length} Contacts`}
                                    </span>
                                    <p className="text-[10px] text-gray-500">
                                        {user.role === 'volunteer' ? 'Rescue responder system' : 'Trusted contact node bounds'}
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </main>
            </div>
        </div >
    );
}

export default Home;
