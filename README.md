# Wave Mobile App

A React Native mobile application built with Expo for event discovery and social networking.

## Features

- **Event Discovery**: Browse and discover events in your area
- **Social Networking**: Connect with friends and join crews
- **Ticket Management**: Purchase and manage event tickets
- **Push Notifications**: Stay updated with real-time notifications
- **Profile Management**: Customize your profile and preferences
- **Campus Integration**: Connect with your college community

## Tech Stack

- **React Native** with Expo SDK 53
- **React Navigation** for navigation
- **Expo Notifications** for push notifications
- **React Query** for data fetching
- **Sentry** for error tracking
- **New Relic** for performance monitoring

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Expo CLI
- iOS Simulator (for iOS development)
- Android Studio (for Android development)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd mobile-v2
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

4. Run on your preferred platform:
```bash
# iOS
npm run ios

# Android
npm run android

# Web
npm run web
```

## Project Structure

```
mobile-v2/
├── app/                    # Main application code
│   ├── components/         # Reusable UI components
│   ├── contexts/          # React contexts
│   ├── details/           # Detail screens and modals
│   ├── navigation/        # Navigation components
│   ├── onboarding/        # Onboarding flow
│   ├── popups/           # Modal components
│   ├── screens/          # Main screen components
│   ├── services/         # API services
│   └── utilities/        # Utility functions
├── android/              # Android-specific configuration
├── assets/              # Static assets (images, fonts, videos)
├── config/              # Configuration files
├── utilities/           # Global utilities
└── tools/               # Development tools
```

## Development

### Code Style

This project uses:
- **Prettier** for code formatting
- **Husky** for git hooks
- **lint-staged** for pre-commit linting

### Building for Production

1. Configure your environment variables in `config/env.js`
2. Build for production:
```bash
eas build --platform ios
eas build --platform android
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and ensure code quality
5. Submit a pull request

## License

This project is private and proprietary.

## Support

For support and questions, please contact the development team.
