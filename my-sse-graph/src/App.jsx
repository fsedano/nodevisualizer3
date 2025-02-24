// src/App.jsx
import { useState, useEffect, useCallback, useRef } from 'react';
import { Network } from 'vis-network/standalone';
import 'vis-network/styles/vis-network.css';

function App() {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [expandedParents, setExpandedParents] = useState(new Set());
  const networkRef = useRef(null);
  const containerRef = useRef(null);
  const positionsRef = useRef({}); // Store node positions

  const toggleParent = useCallback((parentId) => {
    setExpandedParents(prev => {
      const newExpanded = new Set(prev);
      if (newExpanded.has(parentId)) newExpanded.delete(parentId);
      else newExpanded.add(parentId);
      return newExpanded;
    });
  }, []);

  useEffect(() => {
    if (!containerRef.current || !nodes.length || !edges.length) return;

    // Create parent-to-child edges
    const parentChildEdges = nodes
      .filter(node => node.parentID)
      .map(node => ({
        id: `pc-${node.parentID}-${node.id}`,
        from: node.parentID,
        to: node.id,
        hidden: !expandedParents.has(node.parentID),
        color: { color: '#888' },
        dashes: true,
      }));

    const allEdges = [
      ...edges.map(edge => ({
        id: edge.id,
        from: edge.source,
        to: edge.target,
        hidden: nodes.some(n => (n.id === edge.source || n.id === edge.target) && 
                              n.parentID && 
                              !expandedParents.has(n.parentID)),
        color: { color: '#777' },
        dashes: false,
      })),
      ...parentChildEdges,
    ];

    const data = {
      nodes: nodes.map(node => {
        const isHidden = node.parentID && !expandedParents.has(node.parentID);
        const existingPos = positionsRef.current[node.id];
        return {
          id: node.id,
          label: node.label,
          hidden: isHidden,
          group: node.parentID || node.id,
          level: node.parentID ? 1 : 0,
          x: existingPos ? existingPos.x : undefined, // Reuse x position
          y: existingPos ? existingPos.y : undefined, // Reuse y position
          fixed: existingPos && !isHidden ? true : false, // Fix position unless hidden
        };
      }),
      edges: allEdges,
    };

    const options = {
      layout: {
        hierarchical: { enabled: false },
      },
      physics: {
        enabled: !Object.keys(positionsRef.current).length, // Only run physics initially
        barnesHut: {
          gravitationalConstant: -3000,
          centralGravity: 0.2,
          springLength: 80,
          springConstant: 0.05,
          damping: 0.1,
          avoidOverlap: 0.2,
        },
        stabilization: {
          enabled: true,
          iterations: 1000,
        },
      },
      nodes: {
        shape: 'box',
        font: { size: 14 },
        scaling: { min: 10, max: 30 },
      },
      edges: {
        arrows: 'to',
        smooth: { type: 'continuous' },
      },
      groups: {
        '1': { color: { background: '#97C2FC', border: '#2B7CE9' } },
        '2': { color: { background: '#F7C2A8', border: '#D94F2B' } },
      },
      interaction: {
        dragNodes: true,
        zoomView: true,
      },
    };

    if (!networkRef.current) {
      networkRef.current = new Network(containerRef.current, data, options);

      // Store initial positions after stabilization
      networkRef.current.on('stabilized', () => {
        const newPositions = networkRef.current.getPositions();
        positionsRef.current = { ...positionsRef.current, ...newPositions };
        networkRef.current.setOptions({ physics: { enabled: false } }); // Disable physics
        console.log('Stabilized positions:', positionsRef.current);
      });

      // Update positions on drag end
      networkRef.current.on('dragEnd', (params) => {
        if (params.nodes.length > 0) {
          const draggedNodeId = params.nodes[0];
          const newPos = networkRef.current.getPosition(draggedNodeId);
          positionsRef.current[draggedNodeId] = newPos;
        }
      });

      // Toggle on click
      networkRef.current.on('click', (params) => {
        if (params.nodes.length > 0) {
          const nodeId = params.nodes[0];
          const node = nodes.find(n => n.id === nodeId);
          if (node && !node.parentID && node.hasChildren) {
            toggleParent(nodeId);
          }
        }
      });
    } else {
      // Update data without re-running physics if positions exist
      networkRef.current.setData(data);
    }

    console.log('Network updated - Nodes:', data.nodes);
    console.log('Network updated - Edges:', data.edges);

    return () => {
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, [nodes, edges, expandedParents, toggleParent]);

  useEffect(() => {
    const eventSource = new EventSource('http://localhost:3000/events');

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (!data.nodes || !data.edges) return;

      // Only update if data has actually changed
      const newNodes = data.nodes.map(node => ({
        id: node.id.toString(),
        label: node.label || node.id,
        parentID: node.parentID ? node.parentID.toString() : null,
        hasChildren: data.nodes.some(n => n.parentID === node.id),
      }));

      const newEdges = data.edges.map(edge => ({
        id: edge.id.toString(),
        source: edge.source.toString(),
        target: edge.target.toString(),
      }));

      // Check if nodes or edges differ to avoid redundant updates
      const nodesChanged = JSON.stringify(newNodes) !== JSON.stringify(nodes);
      const edgesChanged = JSON.stringify(newEdges) !== JSON.stringify(edges);

      if (nodesChanged || edgesChanged) {
        setNodes(newNodes);
        setEdges(newEdges);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE Error:', error);
      eventSource.close();
    };

    return () => eventSource.close();
  }, [nodes, edges]); // Depend on nodes/edges to avoid infinite loop

  return (
    <div ref={containerRef} style={{ height: '100vh', width: '100vw' }} />
  );
}

export default App;