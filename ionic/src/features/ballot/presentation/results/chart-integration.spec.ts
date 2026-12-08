import Chart from 'chart.js/auto';

describe('Chart.js integration', () => {
  it('registers the chart controllers used by ballot results', () => {
    expect(() => Chart.registry.getController('bar')).not.toThrow();
    expect(() => Chart.registry.getController('doughnut')).not.toThrow();
    expect(() => Chart.registry.getController('pie')).not.toThrow();
  });
});
