'use client'
import { Line } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip } from 'chart.js'
import { useRef } from 'react'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

interface Props {
  data: { hour: number; revenue: number }[]
}

export default function SalesLineChart({ data }: Props) {
  const labels = data.map(d => `${String(d.hour).padStart(2, '0')}:00`)
  const values = data.map(d => d.revenue)

  return (
    <Line
      data={{
        labels,
        datasets: [{
          data: values,
          fill: true,
          borderColor: '#4f8ef7',
          borderWidth: 2,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#4f8ef7',
          backgroundColor: (ctx) => {
            const canvas = ctx.chart.ctx
            const gradient = canvas.createLinearGradient(0, 0, 0, 200)
            gradient.addColorStop(0, 'rgba(79,142,247,0.3)')
            gradient.addColorStop(1, 'rgba(79,142,247,0)')
            return gradient
          },
        }]
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ' R' + (ctx.raw as number).toFixed(2) } }
        },
        scales: {
          x: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4', font: { size: 10 }, maxTicksLimit: 8 } },
          y: { grid: { color: '#2a3045' }, ticks: { color: '#8892a4', font: { size: 10 }, callback: v => 'R' + v }, beginAtZero: true }
        }
      }}
    />
  )
}
