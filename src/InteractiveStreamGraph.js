import React, { Component } from "react";
import * as d3 from "d3";

class InteractiveStreamGraph extends Component {
    componentDidUpdate(){
    const chartData = this.props.csvData;
    console.log("Rendering chart with data:", chartData);
    // Don't render if data is empty
    if (!chartData || chartData.length === 0) {
        return;
    }
    
    // Define the LLM model names to visualize
    const llmModels = ["GPT-4", "Gemini", "PaLM-2", "Claude", "LLaMA-3.1"];

    // Write the D3.js code to create the interactive streamgraph visualization here
    const margin = { top: 35, right: 150, bottom: 20, left: 150 };
    const width = 650 - margin.left - margin.right;
    const height = 500 - margin.top - margin.bottom;
        
    const cont = d3.select('.container')
    cont.selectAll('*').remove();
    cont.attr("transform", `translate(${margin.left},${margin.top})`);

    const colors = { "GPT-4": "#e41a1c", "Gemini": "#377eb8", "PaLM-2": "#4daf4a", "Claude": "#984ea3", "LLaMA-3.1": "#ff7f00" };

    chartData.forEach(d => {
      d.Date = new Date(d.Date);
      llmModels.forEach(attr => d[attr] = +d[attr]);
    });
    
    // const maxSum = d3.sum(llmModels, llm => (d3.max(chartData, d => d[llm])));

    var stack = d3.stack().keys(llmModels).offset(d3.stackOffsetWiggle);
    var stackedSeries = stack(chartData);
    
    const layerMin = d3.min(stackedSeries, layer => d3.min(layer, d => d[0]));
    const layerMax = d3.max(stackedSeries, layer => d3.max(layer, d => d[1]));
    
    var xScale = d3.scaleTime().domain(d3.extent(chartData, d => d.Date)).range([0, width]);
    var yScale = d3.scaleLinear().domain([layerMin - 10, layerMax + 10]).range([height, 0]);
    const colorScale = d3.scaleOrdinal().domain(llmModels).range(Object.values(colors));

    var areaGenerator = d3.area().x(d => xScale(d.data.Date)).y0(d => yScale(d[0])).y1(d => yScale(d[1])).curve(d3.curveCardinal);

    let tooltip = d3.select("#tooltip");

    if (tooltip.empty()) {
      tooltip = d3.select("body")
        .append("div")
        .attr("id", "#tooltip")
        .style("opacity", 0)
        .style("width", "350px")
        .style("height", "170px")
        .style("padding", "8px")
        .style("position", "absolute")
        .style("border-radius", "6px")
        .style("pointer-events", "none")
        .style("background-color", "rgb(240, 240, 240)")
    }

    const tpWidth  = 350;
    const tpHeight = 150;
    const tpMargin = { top: 20, right: 20, bottom: 20, left: 40 };
    const inWidth = tpWidth  - tpMargin.left - tpMargin.right;
    const inHeight = tpHeight - tpMargin.top  - tpMargin.bottom;

    let svg = tooltip.select("svg");
    if (svg.empty()) {
      svg = tooltip.append("svg").attr("width", tpWidth).attr("height", tpHeight);
      svg.append("g").attr("class", "bar-chart").attr("transform", `translate(${tpMargin.left},${tpMargin.top})`);
    }

    cont.selectAll('path').data(stackedSeries).join('path').style('fill', d => colorScale(d.key)).attr('d', d=>areaGenerator(d));
    cont.selectAll(".x-axis").data([null]).join("g").attr("class", "x-axis").attr("transform", `translate(0, ${height})`).call(d3.axisBottom(xScale).ticks(d3.timeMonth.every(1)).tickFormat(d3.timeFormat("%b")));
  
    const legend = cont.append("g").attr("class", "legend").attr("transform", `translate(${width + 50}, ${height - 260})`);

    const item = legend.selectAll(".leg-item")
      .data(llmModels.toReversed())
      .enter()
      .append("g")
      .attr("class", "leg-item")
      .attr("transform", (_, i) => `translate(0, ${i * 28})`);

    item.append("rect").attr("width", 22).attr("height", 22).attr("fill", d => colors[d]);
    item.append("text").attr("x", 24).attr("y", 14).style("font-size", "12px").text(d => d);

    const barChart = svg.select(".bar-chart");
    
    const xBar = d3.scaleBand().domain(chartData.map(d => +d.Date)).range([0, inWidth]).padding(0.1);
    const yBar = d3.scaleLinear().range([inHeight, 0]);

    const showTooltip = (llm, event) => {
      yBar.domain([0, d3.max(chartData, d => d[llm] || 0)]);

      const bars = barChart.selectAll("rect").data(chartData, d => d.Date);
      bars.enter()
        .append("rect")
        .attr("x", d => xBar(+d.Date))
        .attr("width", xBar.bandwidth())
        .attr("y", d => yBar(d[llm] || 0))
        .attr("height", d => inHeight - yBar(d[llm] || 0))
        .attr("fill", colors[llm]);

      bars.attr("x", d => xBar(+d.Date))
        .attr("width", xBar.bandwidth())
        .attr("y", d => yBar(d[llm] || 0))
        .attr("height", d => inHeight - yBar(d[llm] || 0))
        .transition()
        .duration(800)
        .attr("fill", colors[llm]);

      bars.exit()
        .transition()
        .duration(200)
        .attr("y", inHeight)
        .attr("height", 0)
        .remove();

      barChart.selectAll(".x-bar-axis").remove();
      barChart.selectAll(".y-bar-axis").remove();

      barChart.append("g").attr("class", "x-bar-axis").attr("transform", `translate(0,${inHeight})`).call(d3.axisBottom(xBar).tickFormat(d3.timeFormat("%b")).tickSizeOuter(0))
        .selectAll("text")
        .style("font-size", "12px");
      barChart.append("g").attr("class", "y-bar-axis").call(d3.axisLeft(yBar).ticks(6));

      tooltip.style("left", event.pageX - 180 + "px").style("top", event.pageY + 20 + "px").style("opacity", 1);
    };

    cont.selectAll("path")
      .on("mouseover", (event, d) => {
        if (!d || !d.key)
          return;
        showTooltip(d.key, event);
      })
      .on("mousemove", (event) => {
        tooltip.style("left", (event.pageX - 180) + "px").style("top", (event.pageY + 20) + "px");
      })
      .on("mouseout", () => {
        tooltip.style("opacity", 0);
    });

  }

  render() {
    return (
      <svg style={{ width: 700, height: 500, marginTop: "60px"}} className="svg_parent">
        <g className="container"></g>
      </svg>
    );
  }
}

export default InteractiveStreamGraph;