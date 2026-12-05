import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import DepartureSuggestion from './DepartureSuggestion.jsx';

describe('DepartureSuggestion', () => {
  it('shows not enough data when status is not_enough_data and includes disclaimer', () => {
    render(
      <DepartureSuggestion
        suggestion={{
          status: 'not_enough_data',
          suggested_window: null,
          confidence: 'low',
          explanation: 'Not enough forecast data is available.',
          disclaimer: 'Estimate only, not a guarantee of a clear road.',
        }}
      />,
    );

    expect(screen.getByText(/Not enough data for a departure suggestion/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimate, not a guarantee/i)).toBeInTheDocument();
  });
});
