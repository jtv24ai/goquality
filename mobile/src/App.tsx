import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import InspectionListScreen from './screens/InspectionListScreen';
import LabelScanScreen from './screens/LabelScanScreen';
import InspectionFormScreen from './screens/InspectionFormScreen';

const Stack = createNativeStackNavigator();

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="InspectionList">
          <Stack.Screen
            name="InspectionList"
            component={InspectionListScreen}
            options={{title: 'Inspections'}}
          />
          <Stack.Screen
            name="LabelScan"
            component={LabelScanScreen}
            options={{title: 'Scan Label'}}
          />
          <Stack.Screen
            name="InspectionForm"
            component={InspectionFormScreen}
            options={{title: 'Inspection'}}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;

