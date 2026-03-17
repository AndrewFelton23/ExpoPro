'use client'
import { Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

interface Props {
  data: { name: string; revenue: number; units: number }[]
}

export default function TopProductsBar({ data }: Props) {
  if (!data.length) {
    return (
      <Bar
        data={{ labels: ['No data'], datasets: [{ data: [0], backgroundColor: '#2a3045' }] }}
        options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4' } }, y: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4' }, beginAtZero: true } } }}
      />
    )
  }

  return (
    <Bar
      data={{
        labels: data.map(p => p.name),
        datasets: [{
          data: data.map(p => p.revenue),
          backgroundColor: data.map((_, i) => `hsla(${215 + i * 25}, 85%, 65%, 0.8)`),
          borderRadius: 6,
          borderSkipped: false,
        }]
      }}
      options={{
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ' R' + (ctx.raw as number).toFixed(2) } }
        },
        scales: {
          x: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4', callback: v => 'R' + v }, beginAtZero: true },
          y: { grid: { display: false }, ticks: { color: '#f0f4ff', font: { size: 12 } } }
        }
      }}
    />
  )
}
