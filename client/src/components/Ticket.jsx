import React from 'react';

const Ticket = ({ data, onMark, markedNumbers = [] }) => {
    return (
        <div className="ticket">
            {data.map((row, rowIndex) => (
                <div key={rowIndex} className="ticket-row">
                    {row.map((num, colIndex) => (
                        <div
                            key={colIndex}
                            className={`cell ${num === 0 ? 'empty' : 'number'} ${num !== 0 && markedNumbers.includes(num) ? 'marked' : ''}`}
                            onClick={() => num !== 0 && onMark(num)}
                        >
                            {num !== 0 ? num : ''}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
};

export default Ticket;
