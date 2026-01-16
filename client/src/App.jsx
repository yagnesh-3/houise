import { useState, useEffect, useRef } from 'react'
import io from 'socket.io-client'
import './index.css'
import Ticket from './components/Ticket'
import Board from './components/Board'

// Dynamically connect to port 3000 on the same IP address
const socketProtocol = window.location.protocol;
const socketHost = window.location.hostname;
const socketUrl = import.meta.env.DEV
  ? `${socketProtocol}//${socketHost}:3000`
  : undefined; // In prod, undefined lets it autosniff same domain/port

const socket = io(socketUrl);

function App() {
  const [view, setView] = useState('home');
  const [role, setRole] = useState(null);
  const [room, setRoom] = useState({ players: [], numbersDrawn: [], currentNumber: null });
  const [name, setName] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [tickets, setTickets] = useState([]);
  const [markedNumbers, setMarkedNumbers] = useState([]);
  const [showChart, setShowChart] = useState(false);

  // Audio Context for announcer
  const speak = (text) => {
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    socket.on('connect', () => {
      console.log('Connected to server');
    });

    socket.on('player_joined', (player) => {
      setRoom(prev => ({ ...prev, players: [...prev.players, player] }));
    });

    socket.on('game_started', () => {
      if (role === 'player') setView('player-game');
    });

    socket.on('number_drawn', ({ number, history }) => {
      setRoom(prev => ({ ...prev, currentNumber: number, numbersDrawn: history }));
      speak(number.toString());
    });

    socket.on('player_claimed', (data) => {
      // Host gets this
      if (role === 'host') {
        const verify = confirm(`Player ${data.playerName} claims ${data.prizeType}! Approve?`);
        socket.emit('validate_claim', {
          roomId: room.id,
          playerId: data.playerId,
          prizeType: data.prizeType,
          valid: verify
        });
      }
    });

    socket.on('claim_result', ({ playerName, prizeType, valid }) => {
      const msg = `${playerName} CLAIMED ${prizeType}: ${valid ? 'SUCCESS! 🎉' : 'REJECTED ❌'}`;
      alert(msg);
      if (valid) speak(`${playerName} has won ${prizeType}`);
    });

    return () => {
      socket.off('player_joined');
      socket.off('game_started');
      socket.off('number_drawn');
      socket.off('player_claimed');
      socket.off('claim_result');
    };
  }, [role, room.id]);

  // Host Actions
  const createRoom = () => {
    if (!name) return alert('Enter your name');
    socket.emit('create_room', name, ({ roomId }) => {
      setRole('host');
      setRoom(prev => ({ ...prev, id: roomId, hostName: name }));
      setView('host-lobby');
    });
  };

  const startGame = () => {
    socket.emit('start_game', { roomId: room.id });
    setView('host-game');
  };

  const drawNumber = () => {
    socket.emit('draw_number', { roomId: room.id });
  };

  // Player Actions
  const joinRoom = () => {
    if (!name || !joinRoomId) return alert('Enter Name and Room ID');
    socket.emit('join_room', { roomId: joinRoomId, playerName: name }, (res) => {
      if (res.success) {
        setRole('player');
        setRoom(res.roomState);
        if (res.roomState.status === 'PLAYING') {
          setView('player-game');
          // Assume player already has tickets if rejoining? 
          // For now simple flow: new joiners in playing state might have issues if they didn't get tickets.
          // We'll handle ticket selection immediately.
        } else {
          setView('player-ticket-selection');
        }
      } else {
        alert(res.message);
      }
    });
  };

  const getTickets = (count) => {
    socket.emit('request_tickets', { roomId: room.id, count }, ({ tickets }) => {
      setTickets(tickets);
      setView('player-lobby');
    });
  };

  const toggleMark = (num) => {
    setMarkedNumbers(prev =>
      prev.includes(num) ? prev.filter(n => n !== num) : [...prev, num]
    );
  };

  const claimPrize = (type) => {
    // Find which ticket? For now assume checking all or just emit claim
    // User should ideally select which ticket if they have multiple, but typically system checks all.
    // Or user claims generally. We will send ticketIndex 0 for now or handle backend check.
    // Improved: pass ticket index if UI allows selecting ticket. 
    // Simplified: Just emit claim.

    // Let's pass null for ticketIndex and have host manually verify or backend check all.
    // But server code expects ticketIndex. Default to 0. 
    // If user has multiple tickets, we should probably check which one.
    // For MVP, just send 0.
    socket.emit('claim_prize', { roomId: room.id, prizeType: type, ticketIndex: 0 });
  };

  // Renders
  const renderHome = () => (
    <div className="glass-panel">
      <h1>Housie / Tambola</h1>
      <input
        placeholder="Your Name"
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
        <button onClick={createRoom}>Host Game (Offline)</button>
        <div style={{ width: '1px', background: '#ccc' }}></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <input
            placeholder="Room ID"
            value={joinRoomId}
            onChange={e => setJoinRoomId(e.target.value)}
          />
          <button onClick={joinRoom} className="secondary">Join Game (Online)</button>
        </div>
      </div>
    </div>
  );

  const renderHostLobby = () => (
    <div className="glass-panel">
      <h2>Room: {room.id}</h2>
      <p>Share this code with online players.</p>
      <div className="players-list">
        <h3>Players Joined:</h3>
        {room.players.map(p => <div key={p.id}>{p.name}</div>)}
      </div>
      <br />
      <button onClick={startGame}>Start Game</button>
    </div>
  );

  const renderHostGame = () => (
    <div className="game-layout">
      <div className="controls glass-panel">
        <h2>Room: {room.id}</h2>
        <div className="draw-display">
          <div style={{ fontSize: '1.2rem', opacity: 0.7 }}>Current Number</div>
          <div className="big-number">{room.currentNumber || '-'}</div>
          <button onClick={drawNumber} style={{ width: '100%', fontSize: '1.5rem' }}>PICK NEXT</button>
        </div>
        <div className="last-calls">
          <h3>Last 5</h3>
          <div style={{ display: 'flex', gap: '5px', justifyContent: 'center' }}>
            {room.numbersDrawn.slice(-6, -1).reverse().map(n => (
              <div key={n} style={{
                width: 30, height: 30,
                background: 'rgba(255,255,255,0.2)',
                borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>{n}</div>
            ))}
          </div>
        </div>
      </div>
      <div className="board glass-panel">
        <Board drawnNumbers={room.numbersDrawn} />
      </div>
    </div>
  );

  const renderTicketSelection = () => (
    <div className="glass-panel">
      <h2>Select Tickets</h2>
      <p>How many tickets do you want?</p>
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
        <button onClick={() => getTickets(1)}>1 Ticket</button>
        <button onClick={() => getTickets(2)}>2 Tickets</button>
        <button onClick={() => getTickets(3)}>3 Tickets</button>
      </div>
    </div>
  );

  const renderPlayerLobby = () => (
    <div className="glass-panel">
      <h2>Waiting for Host...</h2>
      <p>You have {tickets.length} tickets.</p>
      <p>Game will start soon.</p>
    </div>
  );

  const renderPlayerGame = () => (
    <div>
      <div className="glass-panel" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '0.8rem' }}>Current Call</div>
            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#facc15' }}>{room.currentNumber || '-'}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.8rem' }}>Room: {room.id}</div>
            <button className="secondary" style={{ padding: '5px 10px', fontSize: '0.8rem', marginTop: '5px' }} onClick={() => setShowChart(true)}>Show Chart</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '5px', marginTop: '10px', overflowX: 'auto' }}>
          <button className="secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => claimPrize('Jaldi 5')}>Jaldi 5</button>
          <button className="secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => claimPrize('Top Line')}>Top Line</button>
          <button className="secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => claimPrize('Middle Line')}>Middle Line</button>
          <button className="secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => claimPrize('Bottom Line')}>Bottom Line</button>
          <button className="secondary" style={{ padding: '5px 10px', fontSize: '0.8rem' }} onClick={() => claimPrize('Full House')}>HOUSIE</button>
        </div>
      </div>

      {tickets.map((t, i) => (
        <Ticket
          key={i}
          data={t}
          onMark={toggleMark}
          markedNumbers={markedNumbers}
        />
      ))}

      {showChart && (
        <div className="modal-overlay" onClick={() => setShowChart(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Called Numbers</h2>
              <button className="secondary" onClick={() => setShowChart(false)} style={{ padding: '5px 15px' }}>Close</button>
            </div>
            <Board drawnNumbers={room.numbersDrawn} />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="App">
      {view === 'home' && renderHome()}
      {view === 'host-lobby' && renderHostLobby()}
      {view === 'host-game' && renderHostGame()}
      {view === 'player-ticket-selection' && renderTicketSelection()}
      {view === 'player-lobby' && renderPlayerLobby()}
      {view === 'player-game' && renderPlayerGame()}
    </div>
  )
}

export default App
