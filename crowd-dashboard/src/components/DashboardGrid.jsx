import React, { useState, useEffect } from 'react';

const FESTIVALS = [
  { name: 'Karaga Festival', month: 2 },
  { name: 'Ugadi', month: 3 },
  { name: 'Mysuru Dasara', month: 8 },
  { name: 'Deepavali', month: 9 },
  { name: 'Kadalekai Parishe', month: 10 },
  { name: 'Bengaluru Habba', month: 11 },
  { name: 'Christmas & New Year', month: 11 }
];

export default function DashboardGrid({ activeAlerts, upcomingEvents }) {
  const [nextEvent, setNextEvent] = useState({ name: 'Loading...', timeText: '' });
  const [dispatchStatus, setDispatchStatus] = useState(null);
  const [isDispatching, setIsDispatching] = useState(false);

  const handleDispatch = async () => {
    if (activeAlerts.length === 0) {
      alert("No active surges right now! All sectors clear.");
      return;
    }
    const targetLoc = activeAlerts[0].location;
    setIsDispatching(true);
    
    try {
      const res = await fetch('http://localhost:8000/dispatch-qrt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location: targetLoc })
      });
      const data = await res.json();
      setDispatchStatus(data);
      
      // Keep UI tracker up for 15 seconds to simulate deployment
      setTimeout(() => {
        setDispatchStatus(null);
      }, 15000);
    } catch(e) {
      console.error(e);
      alert("Error dispatching");
    } finally {
      setIsDispatching(false);
    }
  };

  useEffect(() => {
    const currentMonth = new Date().getMonth();
    let upcoming = FESTIVALS.find(f => f.month >= currentMonth);
    if (!upcoming) upcoming = FESTIVALS[0]; 
    
    const monthsAway = upcoming.month - currentMonth;
    let timeText = "";
    
    if (monthsAway === 0) {
      timeText = "Later this month";
    } else if (monthsAway < 0) {
      timeText = `In ${12 + monthsAway} months`;
    } else {
      timeText = `In ${monthsAway} month${monthsAway > 1 ? 's' : ''}`;
    }
    
    setNextEvent({ name: upcoming.name, timeText });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      
      {/* 4-KPI Horizon Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1px', background: 'var(--glass-border)', border: '1px solid var(--glass-border)' }}>
        <div style={{ padding: '1.5rem', background: 'var(--bg-gradient)' }}>
          <label style={{ fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.2em', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
            City-wide Crowd Index
          </label>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.875rem', fontFamily: 'Space Grotesk', fontWeight: 'bold', color: 'var(--primary)' }}>74.2</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--warning)' }}>+2.4%</span>
          </div>
        </div>
        <div style={{ padding: '1.5rem', background: 'var(--bg-gradient)' }}>
          <label style={{ fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.2em', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
            Active Alerts
          </label>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.875rem', fontFamily: 'Space Grotesk', fontWeight: 'bold', color: activeAlerts.length > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
              {activeAlerts.length < 10 ? `0${activeAlerts.length}` : activeAlerts.length}
            </span>
            {activeAlerts.length > 0 && (
              <span style={{ fontSize: '0.625rem', background: 'var(--danger-glass)', padding: '2px 8px', color: 'var(--danger)', borderRadius: '99px' }}>
                High Risk
              </span>
            )}
          </div>
        </div>
        <div style={{ padding: '1.5rem', background: 'var(--bg-gradient)' }}>
          <label style={{ fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.2em', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
            Hotspots Identified
          </label>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.875rem', fontFamily: 'Space Grotesk', fontWeight: 'bold', color: 'var(--warning)' }}>14</span>
            <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>Sectors</span>
          </div>
        </div>
        <div style={{ padding: '1.5rem', background: 'var(--bg-gradient)' }}>
          <label style={{ fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.2em', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
            Upcoming Event
          </label>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem', fontFamily: 'Space Grotesk', fontWeight: 'bold', color: 'var(--text-main)' }}>{nextEvent.name}</span>
            <span style={{ fontSize: '0.625rem', color: 'var(--primary)' }}>{nextEvent.timeText}</span>
          </div>
        </div>
      </div>

      {/* Main Grid Layout for Feeds/Analytics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.5rem' }}>
        
        {/* Left Col: Analytics */}
        <div style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '0.75rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-main)', marginBottom: '1rem' }}>Sector Analysis</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              
              {activeAlerts.length > 0 ? activeAlerts.slice(0, 3).map((alert, idx) => {
                const isCritical = alert.crowd_density > 80000;
                const color = isCritical ? 'var(--danger)' : 'var(--warning)';
                const label = isCritical ? 'Critical' : 'Elevated';
                const percentage = isCritical ? '92%' : '65%';
                
                return (
                  <div key={idx} style={{ padding: '1rem', background: 'var(--surface-highest)', borderLeft: `2px solid ${color}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.875rem', fontFamily: 'Space Grotesk', fontWeight: 500 }}>{alert.location}</span>
                      <span style={{ fontSize: '0.625rem', fontWeight: 'bold', color: color, textTransform: 'uppercase' }}>{label}</span>
                    </div>
                    <div style={{ width: '100%', background: 'rgba(0,0,0,0.3)', height: '4px', marginBottom: '0.5rem' }}>
                      <div style={{ background: color, width: percentage, height: '100%' }}></div>
                    </div>
                    <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>Est. Density: {alert.crowd_density}</span>
                  </div>
                );
              }) : (
                <div style={{ padding: '1rem', background: 'var(--surface-highest)', borderLeft: '2px solid var(--success)' }}>
                  <span style={{ fontSize: '0.875rem', fontFamily: 'Space Grotesk', color: 'var(--success)' }}>All Sectors Nominal</span>
                </div>
              )}

            </div>
          </div>
        </div>

        {/* Middle Col: Alert Feed (Replaces static map) */}
        <div style={{ gridColumn: 'span 4' }}>
          <div className="glass-card" style={{ height: '100%', background: activeAlerts.length > 0 ? 'var(--danger-glass)' : 'var(--glass-bg)', borderColor: activeAlerts.length > 0 ? 'var(--danger)' : 'var(--glass-border)' }}>
            <h3 style={{ fontSize: '0.75rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.1em', color: activeAlerts.length > 0 ? '#ffb4ab' : 'var(--text-main)' }}>
               ⚡ Live Surge Alerts
            </h3>
            
            {activeAlerts.length > 0 ? (
              <ul style={{ paddingLeft: '1.5rem', marginTop: '1rem', color: '#ffb4ab' }}>
                {activeAlerts.map((alert, idx) => (
                  <li key={idx} style={{ marginBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem' }}>
                    <strong style={{ fontFamily: 'Space Grotesk' }}>{alert.location}</strong><br/>
                    <span style={{ fontSize: '0.875rem' }}>{alert.message}</span><br/>
                    <span style={{ fontSize: '0.75rem', color: '#ffdad2' }}>Est. Density: {alert.crowd_density}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div style={{ height: '80%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p className="text-muted">No anomalous surges. All sectors clear.</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Rapid Response & CCTV */}
        <div style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div className="glass-card" style={{ padding: '1.5rem', border: '1px solid rgba(0,218,243,0.3)', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, width: '2rem', height: '2px', background: 'var(--primary)' }}></div>
            <h3 style={{ fontSize: '0.75rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--primary)', marginBottom: '1rem' }}>Rapid Response</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              
              {dispatchStatus ? (
                 <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '1rem', border: '1px solid var(--success)', borderRadius: '8px' }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--success)', marginBottom: '0.5rem' }}>
                     <span style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>✓</span>
                     <strong style={{ fontFamily: 'Space Grotesk', letterSpacing: '0.05em' }}>{dispatchStatus.team_id} EN ROUTE</strong>
                   </div>
                   <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-main)' }}>Target: <span style={{color:'var(--primary)'}}>{dispatchStatus.destination}</span></p>
                   <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>ETA: {dispatchStatus.eta_mins} MIN (From {dispatchStatus.origin_base})</p>
                   <p style={{ margin: '4px 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Operations: {dispatchStatus.personnel_count} QRT Officers</p>
                 </div>
              ) : (
                 <>
                   <button style={{ padding: '0.75rem', background: 'rgba(0,0,0,0.3)', color: 'var(--text-muted)', fontFamily: 'Space Grotesk', fontWeight: 'bold', fontSize: '0.75rem', textTransform: 'uppercase', border: '1px solid var(--outline-variant)', cursor: 'not-allowed' }}>
                     Deploy PA System (Offline)
                   </button>
                   <button 
                     onClick={handleDispatch}
                     disabled={isDispatching}
                     style={{ padding: '0.75rem', background: 'var(--danger)', color: 'white', border: 'none', borderRadius: '4px', fontFamily: 'Space Grotesk', fontWeight: 'bold', fontSize: '0.75rem', textTransform: 'uppercase', cursor: 'pointer', transition: 'all 0.2s' }}>
                     {isDispatching ? 'Commencing Dispatch...' : 'Dispatch Live QRT Unit'}
                   </button>
                 </>
              )}
            </div>
          </div>

          <div className="glass-card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '0.75rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-main)', marginBottom: '1rem' }}>Live Surveillance</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              
              <div style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden' }}>
                <img style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(60%)' }} src="https://lh3.googleusercontent.com/aida-public/AB6AXuArWrgxpUa9k4xUm33H7MNkFMmGNWhqwVaDmqhxSq2B8kmcPD8jGdXAZ5_1SbWFu8h90XSvHGaRUJHILfmjrIA4GYv5KzImPO4zYhwtOk5xgPAWa9mbCzt7zbU2QokfSJw0wpIRYcpjliEqYTNot1CcinwUP8VxmO0R4d_Hwc2JZC8dzrQp1_9b0uivj4fn0VaG7JX-QoEePvWyjrbWKaRMHt7Sj8m3hazdSrP8flEP1quhnqGi2FbBXecWlH1iWlRxY1jG7cHoenzq" alt="CCTV 1" />
                <div style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(0,0,0,0.6)', padding: '2px 4px', fontSize: '8px', color: 'white', fontFamily: 'monospace' }}>CAM-041 MG RD</div>
              </div>
              
              <div style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden' }}>
                <img style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(60%)' }} src="https://lh3.googleusercontent.com/aida-public/AB6AXuDGHv33KtAqptftpvQxOhPl9zLn3KYTQcZrEP55u9uoWSMxq1b7RKFF07E11_A250IxyinQ_x2QQBqAHVGiCqUgSYiyapwgjBIXXKPlIsIrV_N6trxjlvLaZM7h6SpqUces_y0v7UfplCXOBC-0Jw4nMMrdxv3-cH5uIt9PQL6vUKYR_Gz9lw2j2XHUzdCq3nWWhBPqtmm2iqTE17k-ZEnpmgwGtFAzB0Iu8RkcTlgIjaQRe92Sz0SZWNeFV9TdhIesN61Ww9pBfRq8" alt="CCTV 2" />
                <div style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(0,0,0,0.6)', padding: '2px 4px', fontSize: '8px', color: 'white', fontFamily: 'monospace' }}>CAM-082 BRG RD</div>
              </div>
              
              <div style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden' }}>
                <img style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(60%)' }} src="https://lh3.googleusercontent.com/aida-public/AB6AXuBCMbVzdQvtXIwcRd9c6vRHi-9GB-9V10wRdJQ7AyCAEPEnhsrDEAq6eAzGBK9StLVXAc84KlVYBXxDzpqbWiwmIyhcW7k7MgEGWxHZ7MlcNMGNuloCjqHnQUE4YuSyt5zjFNY8dPUmoO6yyhj66BLOQm9AdtPbwWsuD0474FMhDcluzYEAkxtrmZTJSleh6DNsfU8cxLzeYjLHtIlfa4mX58ryl1VfEsyqHHBFSTLaf1rHEWjed151hAxnHynP_v-ke_tXtiynxOnQ" alt="CCTV 3" />
                <div style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(0,0,0,0.6)', padding: '2px 4px', fontSize: '8px', color: 'white', fontFamily: 'monospace' }}>CAM-015 CHR ST</div>
              </div>

              <div style={{ aspectRatio: '16/9', background: '#000', position: 'relative', overflow: 'hidden' }}>
                <img style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(60%)' }} src="https://lh3.googleusercontent.com/aida-public/AB6AXuBJYIlxunZf3Tt6e68Q0IT6eLR7oI63DWE5q4ccQmLqxM5MD9eZynofNeEyhqmi9N5fR6u-5385F6sUEEeOodnLugrDvWbNfj_QZNVti1PVXLIvApNVPPpazDYuFvUf5bAjzn8qtwEpTdsEI9RkuAh5OZh0MBtpzxz1dpw0WXCmWVxbRP92lOaUxBgv4I0IMy00fV6xySKrZQX4YiEeh2lshGZmsdTw-XoTEjsfz8RBgc63iomMkclNUu4OrlcxTcjUFN1T1iIZe9mv" alt="CCTV 4" />
                <div style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(0,0,0,0.6)', padding: '2px 4px', fontSize: '8px', color: 'white', fontFamily: 'monospace' }}>CAM-112 METRO</div>
              </div>
              
            </div>
          </div>
          
        </div>

      </div>
    </div>
  );
}
