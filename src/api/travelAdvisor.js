import axios from 'axios'

const travelAdvisorClient = axios.create({
  baseURL: 'https://travel-advisor.p.rapidapi.com',
  headers: {
    'x-rapidapi-host': 'travel-advisor.p.rapidapi.com',
  },
})

const weatherClient = axios.create({
  baseURL: 'https://community-open-weather-map.p.rapidapi.com',
  headers: {
    'x-rapidapi-host': 'community-open-weather-map.p.rapidapi.com',
  },
})

const withRapidApiKey = (headers = {}) => {
  const travelKey = import.meta.env.VITE_RAPID_API_TRAVEL_API_KEY
  const weatherKey = import.meta.env.VITE_RAPID_API_WEATHER_API_KEY

  console.log('🔑 API Keys check:')
  console.log('🔑 Travel API Key:', travelKey ? 'Present' : 'Missing')
  console.log('🔑 Weather API Key:', weatherKey ? 'Present' : 'Missing')

  return {
    travelHeaders: {
      ...headers,
      'x-rapidapi-key': travelKey ?? '',
    },
    weatherHeaders: {
      ...headers,
      'x-rapidapi-key': weatherKey ?? '',
    },
  }
}

export const getPlacesData = async (type, sw, ne) => {
  console.log('🌐 API: Fetching places data...')
  console.log('🌐 API: Type:', type)
  console.log('🌐 API: SW bounds:', sw)
  console.log('🌐 API: NE bounds:', ne)
  
  try {
    const { travelHeaders } = withRapidApiKey()
    console.log('🌐 API: API Key present:', !!travelHeaders['x-rapidapi-key'])
    
    if (!travelHeaders['x-rapidapi-key']) {
      console.error('❌ Missing RapidAPI Travel Advisor key (VITE_RAPID_API_TRAVEL_API_KEY).')
      return []
    }

    const params = {
      bl_latitude: sw.lat,
      bl_longitude: sw.lng,
      tr_latitude: ne.lat,
      tr_longitude: ne.lng,
        limit: 20,
    }
    
    console.log('🌐 API: Request params:', params)
    console.log('🌐 API: Request URL:', `/${type}/list-in-boundary`)

    const response = await travelAdvisorClient.get(`/${type}/list-in-boundary`, {
      params,
      headers: travelHeaders,
    })

    console.log('🌐 API: Response status:', response.status)
    console.log('🌐 API: Response data keys:', Object.keys(response.data || {}))
    console.log('🌐 API: Places count:', response.data?.data?.length || 0)
    
    const places = response.data?.data ?? []
    console.log('🌐 API: Returning', places.length, 'places')
    
    return places
  } catch (error) {
    console.error('❌ API: Unable to fetch places data')
    console.error('❌ API: Error message:', error.message)
    console.error('❌ API: Error response:', error.response?.data)
    console.error('❌ API: Error status:', error.response?.status)
    console.error('❌ API: Full error:', error)
    return []
  }
}

export const getWeatherData = async (lat, lng) => {
  try {
    if (!lat || !lng) return null

    const { weatherHeaders } = withRapidApiKey()
    if (!weatherHeaders['x-rapidapi-key']) {
      console.warn('Missing RapidAPI Weather key (VITE_RAPID_API_WEATHER_API_KEY).')
      return null
    }

    const response = await weatherClient.get('/find', {
      params: { lat, lon: lng },
      headers: weatherHeaders,
    })

    return response.data ?? null
  } catch (error) {
    console.error('Unable to fetch weather data', error)
    return null
  }
}



