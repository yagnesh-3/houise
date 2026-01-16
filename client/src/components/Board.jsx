import React from 'react';

const Board = ({ drawnNumbers }) => {
    const numbers = Array.from({ length: 90 }, (_, i) => i + 1);

    return (
        <div className="board-grid">
            {numbers.map(num => (
                <div
                    key={num}
                    className={`board-cell ${drawnNumbers.includes(num) ? 'drawn' : ''}`}
                >
                    {num}
                </div>
            ))}
        </div>
    );
};

export default Board;
