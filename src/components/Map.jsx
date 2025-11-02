import { GoogleMap, InfoWindowF, MarkerF } from '@react-google-maps/api'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import mapStyles from '../constants/mapStyles'

const containerClassName = 'h-full w-full'

const Map = ({
  isLoaded,
  hasError,
  coords,
  setCoords,
  setBounds,
  places,
  selectedPlaceId,
  onSelectPlace,
  weather,
}) => {
  const [mapRef, setMapRef] = useState(null)
  const [activeMarkerId, setActiveMarkerId] = useState(null)
  const [currentZoom, setCurrentZoom] = useState(14)
  const prevCoordsRef = useRef(null)

  // Handle coordinate changes (e.g., from search) - zoom out and update bounds
  useEffect(() => {
    if (!coords || !mapRef) return
    
    // Check if coords actually changed (to avoid unnecessary updates)
    const coordsStr = `${coords.lat},${coords.lng}`
    const prevCoordsStr = prevCoordsRef.current ? `${prevCoordsRef.current.lat},${prevCoordsRef.current.lng}` : null
    
    if (coordsStr === prevCoordsStr) return
    
    // Store previous coords before updating
    const prevCoords = prevCoordsRef.current
    prevCoordsRef.current = coords
    
    // If this is a new search location (significant change > 0.1 degrees), zoom out
    const isSearchAction = !prevCoords || 
      (Math.abs(coords.lat - prevCoords.lat) > 0.1 || 
       Math.abs(coords.lng - prevCoords.lng) > 0.1)
    
    if (isSearchAction) {
      console.log('🔍 New location detected - zooming out to show area')
      // Zoom out to show a wider area (zoom level 13 for city view)
      const searchZoom = 13
      setCurrentZoom(searchZoom)
      mapRef.setZoom(searchZoom)
      mapRef.panTo({ lat: coords.lat, lng: coords.lng })
      
      // Force bounds update after a short delay to ensure map has updated
      setTimeout(() => {
        if (mapRef) {
          const bounds = mapRef.getBounds()
          if (bounds) {
            const northEast = bounds.getNorthEast()
            const southWest = bounds.getSouthWest()
            const boundsData = {
              ne: { lat: northEast.lat(), lng: northEast.lng() },
              sw: { lat: southWest.lat(), lng: southWest.lng() },
            }
            console.log('🗺️ Updating bounds for search location:', boundsData)
            setBounds(boundsData)
          }
        }
      }, 500)
    }
  }, [coords, mapRef, setBounds])

  useEffect(() => {
    if (selectedPlaceId) {
      setActiveMarkerId(selectedPlaceId)
      
      // Center map on selected place
      const selectedPlace = places.find((place) => place.uid === selectedPlaceId)
      if (selectedPlace && mapRef && selectedPlace.latitude && selectedPlace.longitude) {
        const position = {
          lat: Number(selectedPlace.latitude),
          lng: Number(selectedPlace.longitude),
        }
        console.log('📍 Centering map on selected place:', selectedPlace.name)
        mapRef.panTo(position)
        // Zoom in slightly when selecting a place
        mapRef.setZoom(15)
      }
    } else {
      setActiveMarkerId(null)
    }
  }, [selectedPlaceId, places, mapRef])

  const handleLoad = useCallback((map) => {
    console.log('🗺️ Map loaded successfully')
    setMapRef(map)
    const zoom = map.getZoom()
    if (zoom>13) {
      setCurrentZoom(zoom)
      console.log('📍 Initial zoom level:', zoom)
    }
  }, [])

  const handleUnmount = useCallback(() => {
    console.log('🗺️ Map unmounted')
    setMapRef(null)
  }, [])

  // Store previous bounds to compare for significant changes
  const prevBoundsRef = useRef(null)

  // Helper function to check if bounds changed significantly (prevent minor updates)
  const hasSignificantChange = useCallback((newBounds, oldBounds) => {
    if (!oldBounds || !newBounds) return true

    // Threshold for significant change (approximately 1km at equator)
    const THRESHOLD = 0.01 // degrees

    const latDiff = Math.abs(newBounds.ne.lat - oldBounds.ne.lat) +
                    Math.abs(newBounds.sw.lat - oldBounds.sw.lat)
    const lngDiff = Math.abs(newBounds.ne.lng - oldBounds.ne.lng) +
                    Math.abs(newBounds.sw.lng - oldBounds.sw.lng)

    const hasSignificantLatChange = latDiff > THRESHOLD
    const hasSignificantLngChange = lngDiff > THRESHOLD

    return hasSignificantLatChange || hasSignificantLngChange
  }, [])

  const updateBounds = useCallback(() => {
    if (!mapRef) {
      console.warn('⚠️ Map ref not available')
      return
    }

    const newBounds = mapRef.getBounds()
    const newCenter = mapRef.getCenter()
    const newZoom = mapRef.getZoom()

    if (newCenter) {
      const centerCoords = { lat: newCenter.lat(), lng: newCenter.lng() }
      // Only update coords if they changed significantly (avoid minor drift)
      setCoords((prevCoords) => {
        if (!prevCoords) return centerCoords
        const latDiff = Math.abs(centerCoords.lat - prevCoords.lat)
        const lngDiff = Math.abs(centerCoords.lng - prevCoords.lng)
        const THRESHOLD = 0.001 // Very small threshold for center
        
        if (latDiff > THRESHOLD || lngDiff > THRESHOLD) {
          console.log('📍 Map center updated:', centerCoords)
          return centerCoords
        }
        return prevCoords
      })
    }

    if (newZoom !== undefined && newZoom !== currentZoom) {
      console.log('🔍 Zoom changed from', currentZoom, 'to', newZoom)
      setCurrentZoom(newZoom)
    }

    if (newBounds) {
      const northEast = newBounds.getNorthEast()
      const southWest = newBounds.getSouthWest()

      const boundsData = {
        ne: { lat: northEast.lat(), lng: northEast.lng() },
        sw: { lat: southWest.lat(), lng: southWest.lng() },
      }

      // Only update bounds if there's a significant change
      if (hasSignificantChange(boundsData, prevBoundsRef.current)) {
        console.log('🗺️ Bounds updated (significant change):', boundsData)
        prevBoundsRef.current = boundsData
        setBounds(boundsData)
      } else {
        console.log('⏭️ Skipping bounds update (minor change)')
      }
    }
  }, [mapRef, setBounds, currentZoom, hasSignificantChange])

  const handleIdle = useCallback(() => {
    console.log('⏸️ Map idle - updating bounds')
    updateBounds()
  }, [updateBounds])

  // Remove immediate zoom trigger - only update on idle to prevent too many API calls
  const handleZoomChanged = useCallback(() => {
    if (!mapRef) return
    const newZoom = mapRef.getZoom()
    if (newZoom !== undefined && newZoom !== currentZoom) {
      console.log('🔍 Zoom changed from', currentZoom, 'to', newZoom, '- waiting for idle')
      setCurrentZoom(newZoom)
      // Don't trigger updateBounds immediately - let onIdle handle it
    }
  }, [mapRef, currentZoom])

  // Remove immediate drag end trigger - only update on idle
  const handleDragEnd = useCallback(() => {
    console.log('🖱️ Map drag ended - waiting for idle')
    // Don't trigger updateBounds immediately - let onIdle handle it
  }, [])

  const mapOptions = useMemo(
    () => ({
      disableDefaultUI: true,
      zoomControl: true,
      styles: mapStyles,
      clickableIcons: true,
    }),
    [],
  )

  const handleMarkerClick = (place) => {
    setActiveMarkerId(place.uid)
    onSelectPlace(place.uid)
  }

  if (hasError) {
    return (
      <section className="flex h-[75vh] items-center justify-center rounded-2xl border border-dashed border-red-200 bg-white text-sm text-red-600 shadow-sm">
        Add your Google Maps API key to preview the interactive map.
      </section>
    )
  }

  if (!isLoaded) {
    return (
      <section className="flex h-[75vh] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-sm text-slate-400 shadow-sm">
        Preparing the map experience…
      </section>
    )
  }

  if (!coords) {
    return (
      <section className="flex h-[75vh] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-sm text-slate-400 shadow-sm">
        Allow location access or search for a place to get started.
      </section>
    )
  }

  const defaultCenter = {
    lat: Number(coords.lat) || 40.7128,
    lng: Number(coords.lng) || -74.006,
  }

  return (
    <section className="h-[75vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <GoogleMap
        mapContainerClassName={containerClassName}
        center={defaultCenter}
        zoom={currentZoom}
        options={mapOptions}
        onLoad={handleLoad}
        onUnmount={handleUnmount}
        onIdle={handleIdle}
        onZoomChanged={handleZoomChanged}
        onDragEnd={handleDragEnd}
      >
        {/* Only show selected place on map if one is selected, otherwise show all */}
        {(selectedPlaceId 
          ? places.filter((place) => place.uid === selectedPlaceId)
          : places
        )
          .filter((place) => Number(place.latitude) && Number(place.longitude))
          .map((place) => {
            const position = {
              lat: Number(place.latitude),
              lng: Number(place.longitude),
            }

            return (
              <MarkerF
                key={place.uid}
                position={position}
                onClick={() => handleMarkerClick(place)}
                title={place.name}
              >
                {activeMarkerId === place.uid && (
                  <InfoWindowF onCloseClick={() => setActiveMarkerId(null)}>
                    <div className="max-w-[200px]">
                      <p className="font-semibold text-slate-900">{place.name}</p>
                      {place.ranking && (
                        <p className="mt-1 text-xs text-slate-500">{place.ranking}</p>
                      )}
                      {place.rating && (
                        <p className="mt-1 text-xs text-slate-500">Rating: {place.rating}</p>
                      )}
                    </div>
                  </InfoWindowF>
                )}
              </MarkerF>
            )
          })}

        {weather?.list?.map((weatherPoint, index) => {
          const position = {
            lat: weatherPoint.coord.lat,
            lng: weatherPoint.coord.lon,
          }

          const iconUrl = `http://openweathermap.org/img/w/${weatherPoint.weather[0].icon}.png`

          const hasGoogle = typeof window !== 'undefined' && window.google && window.google.maps

          const icon = hasGoogle
              ? {
                  url: iconUrl,
                  scaledSize: new window.google.maps.Size(48, 48),
                }
              : {
                  url: iconUrl,
                }

          return (
            <MarkerF
              key={`weather-${index}`}
              position={position}
              icon={icon}
              clickable={false}
            />
          )
        })}
      </GoogleMap>
    </section>
  )
}

export default Map


